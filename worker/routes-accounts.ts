import { Hono } from 'hono'
import { z } from 'zod'
import { hashPassword } from './password.ts'
import { endAllSessions, requireStaff } from './session.ts'
import type { AppEnv } from './types.ts'
import { body, clean, createUserSchema, emailSchema, fail, farmSchema, passwordSchema } from './validation.ts'

export const accountRoutes = new Hono<AppEnv>()

// ---- Farms (public list; staff manage)

accountRoutes.get('/farms', async (c) => {
  const { results } = await c.env.DB.prepare('select id, name, county, farmer, is_own_farm from farms order by name').all<Record<string, unknown>>()
  return c.json(results.map((f) => ({ ...f, is_own_farm: f.is_own_farm === 1 })))
})

accountRoutes.post('/farms', async (c) => {
  requireStaff(c)
  const d = clean(await body(c, farmSchema))
  const id = crypto.randomUUID()
  await c.env.DB.prepare('insert into farms (id, name, county, farmer, is_own_farm) values (?, ?, ?, ?, ?)')
    .bind(id, d.name, d.county, d.farmer ?? null, d.is_own_farm ? 1 : 0).run()
  return c.json({ id }, 201)
})

accountRoutes.patch('/farms/:id', async (c) => {
  requireStaff(c)
  const d = clean(await body(c, farmSchema))
  const result = await c.env.DB.prepare('update farms set name = ?, county = ?, farmer = ?, is_own_farm = ? where id = ?')
    .bind(d.name, d.county, d.farmer ?? null, d.is_own_farm ? 1 : 0, c.req.param('id')).run()
  if (!result.meta.changes) fail(404, 'Farm not found')
  return c.json({ ok: true })
})

accountRoutes.delete('/farms/:id', async (c) => {
  requireStaff(c)
  const id = c.req.param('id')
  const used = await c.env.DB.prepare('select 1 as ok from production_batches where farm_id = ?').bind(id).first()
  if (used) fail(409, 'This farm still has batches. Delete or move them first.')
  const result = await c.env.DB.prepare('delete from farms where id = ?').bind(id).run()
  if (!result.meta.changes) fail(404, 'Farm not found')
  return c.json({ ok: true })
})

// ---- Which farmer belongs to which farm

accountRoutes.get('/farm-members', async (c) => {
  requireStaff(c)
  const { results } = await c.env.DB.prepare(
    'select m.farm_id, m.user_id, u.email from farm_members m join users u on u.id = m.user_id order by u.email',
  ).all()
  return c.json(results)
})

accountRoutes.post('/farms/:id/members', async (c) => {
  requireStaff(c)
  const { email } = await body(c, z.object({ email: emailSchema }))
  const farmId = c.req.param('id')
  if (!(await c.env.DB.prepare('select 1 as ok from farms where id = ?').bind(farmId).first())) fail(404, 'That farm does not exist')
  const user = await c.env.DB.prepare('select id from users where email = ?').bind(email).first<{ id: string }>()
  if (!user) fail(404, 'No account found for that email. Create the account first.')
  await c.env.DB.prepare('insert or ignore into farm_members (user_id, farm_id) values (?, ?)').bind(user.id, farmId).run()
  return c.json({ ok: true }, 201)
})

accountRoutes.delete('/farms/:id/members/:userId', async (c) => {
  requireStaff(c)
  await c.env.DB.prepare('delete from farm_members where farm_id = ? and user_id = ?').bind(c.req.param('id'), c.req.param('userId')).run()
  return c.json({ ok: true })
})

// ---- Accounts. Staff create them and set temporary passwords; there is no sign-up and no email.

accountRoutes.get('/users', async (c) => {
  requireStaff(c)
  const [users, members] = await c.env.DB.batch([
    c.env.DB.prepare('select id, email, is_staff, totp_secret is not null as two_factor, created_at from users order by email'),
    c.env.DB.prepare('select user_id, farm_id from farm_members'),
  ])
  return c.json(
    (users.results as { id: string; email: string; is_staff: number; two_factor: number; created_at: string }[]).map((u) => ({
      id: u.id,
      email: u.email,
      isStaff: u.is_staff === 1,
      twoFactor: u.two_factor === 1,
      createdAt: u.created_at,
      farmIds: (members.results as { user_id: string; farm_id: string }[]).filter((m) => m.user_id === u.id).map((m) => m.farm_id),
    })),
  )
})

accountRoutes.post('/users', async (c) => {
  requireStaff(c)
  const { email, password, isStaff, farmId } = await body(c, createUserSchema)
  if (await c.env.DB.prepare('select 1 as ok from users where email = ?').bind(email).first()) fail(409, 'An account with that email already exists')
  if (farmId && !(await c.env.DB.prepare('select 1 as ok from farms where id = ?').bind(farmId).first())) fail(400, 'That farm does not exist')

  const id = crypto.randomUUID()
  const statements = [
    c.env.DB.prepare('insert into users (id, email, password_hash, is_staff) values (?, ?, ?, ?)').bind(id, email, await hashPassword(password), isStaff ? 1 : 0),
  ]
  if (farmId) statements.push(c.env.DB.prepare('insert into farm_members (user_id, farm_id) values (?, ?)').bind(id, farmId))
  await c.env.DB.batch(statements)
  return c.json({ id }, 201)
})

// Staff set a new temporary password for someone who forgot theirs. It signs them out everywhere.
accountRoutes.post('/users/:id/password', async (c) => {
  requireStaff(c)
  const { password } = await body(c, z.object({ password: passwordSchema }))
  const id = c.req.param('id')
  const result = await c.env.DB.prepare('update users set password_hash = ? where id = ?').bind(await hashPassword(password), id).run()
  if (!result.meta.changes) fail(404, 'Account not found')
  await endAllSessions(c, id)
  return c.json({ ok: true })
})

// Someone lost their phone and has no recovery codes: staff switch their sign-in codes off and sign them out
// everywhere. They can turn codes on again themselves after signing in.
accountRoutes.post('/users/:id/2fa/reset', async (c) => {
  const me = requireStaff(c)
  const id = c.req.param('id')
  if (id === me.id) fail(400, 'Use "Turn off sign-in codes" on your own portal page')
  const result = await c.env.DB.prepare('update users set totp_secret = null, totp_pending = null, totp_last_step = 0 where id = ?').bind(id).run()
  if (!result.meta.changes) fail(404, 'Account not found')
  await c.env.DB.batch([c.env.DB.prepare('delete from recovery_codes where user_id = ?').bind(id), c.env.DB.prepare('delete from sessions where user_id = ?').bind(id)])
  return c.json({ ok: true })
})

accountRoutes.delete('/users/:id', async (c) => {
  const me = requireStaff(c)
  const id = c.req.param('id')
  if (id === me.id) fail(400, 'You cannot delete your own account')
  const result = await c.env.DB.prepare('delete from users where id = ?').bind(id).run()
  if (!result.meta.changes) fail(404, 'Account not found')
  return c.json({ ok: true })
})
