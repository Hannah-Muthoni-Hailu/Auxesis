import { Hono } from 'hono'
import { z } from 'zod'
import { DUMMY_HASH, hashPassword, verifyPassword } from './password.ts'
import { clientIp, endAllSessions, endSession, recordHit, requireUser, startSession, tooMany } from './session.ts'
import type { AppEnv } from './types.ts'
import { body, fail, passwordSchema } from './validation.ts'

const WINDOW = 15 * 60
const MAX_PER_EMAIL = 8
const MAX_PER_IP = 30

const loginSchema = z.object({ email: z.string().trim().max(200), password: z.string().max(200) })
const changePasswordSchema = z.object({ currentPassword: z.string().max(200), newPassword: passwordSchema })

export const authRoutes = new Hono<AppEnv>()

// Who am I? The browser asks this once on load instead of keeping its own copy of the session.
authRoutes.get('/me', (c) => {
  const user = c.get('user')
  return c.json(
    user
      ? { user: { id: user.id, email: user.email }, isStaff: user.isStaff, farmIds: user.farmIds }
      : { user: null, isStaff: false, farmIds: [] },
  )
})

authRoutes.post('/login', async (c) => {
  const { email, password } = await body(c, loginSchema)
  const emailKey = `login:email:${email.toLowerCase()}`
  const ipKey = `login:ip:${clientIp(c)}`
  if ((await tooMany(c.env.DB, emailKey, MAX_PER_EMAIL, WINDOW)) || (await tooMany(c.env.DB, ipKey, MAX_PER_IP, WINDOW))) {
    fail(429, 'Too many sign-in attempts. Please wait 15 minutes and try again.')
  }

  const row = await c.env.DB.prepare('select id, email, password_hash, is_staff from users where email = ?')
    .bind(email)
    .first<{ id: string; email: string; password_hash: string; is_staff: number }>()
  const ok = await verifyPassword(password, row?.password_hash ?? DUMMY_HASH)
  if (!row || !ok) {
    await Promise.all([recordHit(c.env.DB, emailKey), recordHit(c.env.DB, ipKey)])
    fail(401, 'Wrong email or password')
  }

  await startSession(c, row.id)
  const farms = await c.env.DB.prepare('select farm_id from farm_members where user_id = ?').bind(row.id).all<{ farm_id: string }>()
  return c.json({
    user: { id: row.id, email: row.email },
    isStaff: row.is_staff === 1,
    farmIds: farms.results.map((f) => f.farm_id),
  })
})

authRoutes.post('/logout', async (c) => {
  await endSession(c)
  return c.json({ ok: true })
})

// A person changing their own password. Staff set a temporary one for farmers in routes-accounts.ts.
authRoutes.post('/password', async (c) => {
  const user = requireUser(c)
  const { currentPassword, newPassword } = await body(c, changePasswordSchema)
  const row = await c.env.DB.prepare('select password_hash from users where id = ?').bind(user.id).first<{ password_hash: string }>()
  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) fail(400, 'Your current password is not right')
  await c.env.DB.prepare('update users set password_hash = ? where id = ?').bind(await hashPassword(newPassword), user.id).run()
  await endAllSessions(c, user.id)
  await startSession(c, user.id)
  return c.json({ ok: true })
})
