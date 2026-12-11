import { Hono, type Context } from 'hono'
import { z } from 'zod'
import { DUMMY_HASH, hashPassword, verifyPassword } from './password.ts'
import { checkSecondFactor } from './routes-2fa.ts'
import { clientIp, endAllSessions, endSession, hashToken, newSecretToken, recordHit, requireUser, startSession, tooMany } from './session.ts'
import type { AppEnv } from './types.ts'
import { body, fail, passwordSchema } from './validation.ts'

const WINDOW = 15 * 60
const MAX_PER_EMAIL = 8
const MAX_PER_IP = 30

const CHALLENGE_MINUTES = 5
const MAX_CODE_TRIES = 5

const codeLoginSchema = z.object({ challenge: z.string().min(10).max(100), code: z.string().trim().min(6).max(30) })
const loginSchema = z.object({ email: z.string().trim().max(200), password: z.string().max(200) })
const changePasswordSchema = z.object({ currentPassword: z.string().max(200), newPassword: passwordSchema })

export const authRoutes = new Hono<AppEnv>()

// Who am I? The browser asks this once on load instead of keeping its own copy of the session.
authRoutes.get('/me', (c) => {
  const user = c.get('user')
  return c.json(
    user
      ? { user: { id: user.id, email: user.email }, isStaff: user.isStaff, twoFactor: user.twoFactor, farmIds: user.farmIds }
      : { user: null, isStaff: false, twoFactor: false, farmIds: [] },
  )
})

authRoutes.post('/login', async (c) => {
  const { email, password } = await body(c, loginSchema)
  const emailKey = `login:email:${email.toLowerCase()}`
  const ipKey = `login:ip:${clientIp(c)}`
  if ((await tooMany(c.env.DB, emailKey, MAX_PER_EMAIL, WINDOW)) || (await tooMany(c.env.DB, ipKey, MAX_PER_IP, WINDOW))) {
    fail(429, 'Too many sign-in attempts. Please wait 15 minutes and try again.')
  }

  const row = await c.env.DB.prepare('select id, email, password_hash, is_staff, totp_secret from users where email = ?')
    .bind(email)
    .first<{ id: string; email: string; password_hash: string; is_staff: number; totp_secret: string | null }>()
  const ok = await verifyPassword(password, row?.password_hash ?? DUMMY_HASH)
  if (!row || !ok) {
    await Promise.all([recordHit(c.env.DB, emailKey), recordHit(c.env.DB, ipKey)])
    fail(401, 'Wrong email or password')
  }

  // Right password but sign-in codes are on: no session yet, only a short-lived pass to the next step.
  if (row.totp_secret) {
    const challenge = newSecretToken()
    await c.env.DB.batch([
      c.env.DB.prepare('delete from login_challenges where expires_at < ?').bind(new Date().toISOString()),
      c.env.DB.prepare('insert into login_challenges (id, user_id, expires_at) values (?, ?, ?)').bind(
        await hashToken(challenge),
        row.id,
        new Date(Date.now() + CHALLENGE_MINUTES * 60_000).toISOString(),
      ),
    ])
    return c.json({ needsCode: true, challenge })
  }
  return finishLogin(c, row)
})

async function finishLogin(c: Context<AppEnv>, row: { id: string; email: string; is_staff: number }) {
  await startSession(c, row.id)
  const farms = await c.env.DB.prepare('select farm_id from farm_members where user_id = ?').bind(row.id).all<{ farm_id: string }>()
  const two = await c.env.DB.prepare('select totp_secret is not null as on_ from users where id = ?').bind(row.id).first<{ on_: number }>()
  return c.json({
    user: { id: row.id, email: row.email },
    isStaff: row.is_staff === 1,
    twoFactor: two?.on_ === 1,
    farmIds: farms.results.map((f) => f.farm_id),
  })
}

// Second step of signing in: the 6-digit code from the app (or a recovery code).
authRoutes.post('/login/code', async (c) => {
  const { challenge, code } = await body(c, codeLoginSchema)
  const ipKey = `login:ip:${clientIp(c)}`
  if (await tooMany(c.env.DB, ipKey, MAX_PER_IP, WINDOW)) fail(429, 'Too many sign-in attempts. Please wait 15 minutes and try again.')

  const id = await hashToken(challenge)
  const row = await c.env.DB.prepare(
    `select c.attempts, c.expires_at, u.id, u.email, u.is_staff, u.totp_secret, u.totp_last_step
     from login_challenges c join users u on u.id = c.user_id where c.id = ?`,
  )
    .bind(id)
    .first<{ attempts: number; expires_at: string; id: string; email: string; is_staff: number; totp_secret: string | null; totp_last_step: number }>()
  if (!row || row.expires_at < new Date().toISOString()) fail(401, 'That sign-in took too long. Please enter your password again.')

  const emailKey = `login:email:${row.email.toLowerCase()}`
  if (await tooMany(c.env.DB, emailKey, MAX_PER_EMAIL, WINDOW)) fail(429, 'Too many sign-in attempts. Please wait 15 minutes and try again.')

  if (!(await checkSecondFactor(c.env.DB, row.id, row, code))) {
    await Promise.all([recordHit(c.env.DB, emailKey), recordHit(c.env.DB, ipKey)])
    if (row.attempts + 1 >= MAX_CODE_TRIES) {
      await c.env.DB.prepare('delete from login_challenges where id = ?').bind(id).run()
      fail(401, 'Too many wrong codes. Please enter your password again.')
    }
    await c.env.DB.prepare('update login_challenges set attempts = attempts + 1 where id = ?').bind(id).run()
    fail(401, 'That code is not right. Check the code in your app and try again.')
  }
  await c.env.DB.prepare('delete from login_challenges where id = ?').bind(id).run()
  return finishLogin(c, row)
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
