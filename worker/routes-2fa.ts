import { Hono } from 'hono'
import { z } from 'zod'
import { verifyPassword } from './password.ts'
import { hashToken, recordHit, requireUser, tooMany } from './session.ts'
import { matchTotp, newRecoveryCode, newTotpSecret, normaliseCode, otpauthUri } from './totp.ts'
import type { AppEnv } from './types.ts'
import { body, fail } from './validation.ts'

const WINDOW = 15 * 60
const MAX_WRONG = 8
const RECOVERY_CODES = 10

const codeSchema = z.object({ code: z.string().trim().min(6).max(30) })
const confirmSchema = z.object({ password: z.string().max(200), code: z.string().trim().min(6).max(30) })

interface TwoFactorRow {
  totp_secret: string | null
  totp_last_step: number
}

/**
 * Checks a 6-digit code from the app, or one unused recovery code. A code from the app works once.
 * Returns true if the person got in.
 */
export async function checkSecondFactor(db: D1Database, userId: string, row: TwoFactorRow, input: string): Promise<boolean> {
  if (!row.totp_secret) return false
  const code = normaliseCode(input)
  if (/^\d{6}$/.test(code)) {
    const step = await matchTotp(row.totp_secret, code)
    if (step === null) return false
    const used = await db.prepare('update users set totp_last_step = ?1 where id = ?2 and totp_last_step < ?1').bind(step, userId).run()
    return used.meta.changes === 1
  }
  if (code.length === 10) {
    const used = await db
      .prepare('update recovery_codes set used_at = ? where user_id = ? and code_hash = ? and used_at is null')
      .bind(new Date().toISOString(), userId, await hashToken(code))
      .run()
    return used.meta.changes === 1
  }
  return false
}

export const twoFactorRoutes = new Hono<AppEnv>()

const loadRow = (db: D1Database, id: string) =>
  db.prepare('select password_hash, totp_secret, totp_pending, totp_last_step from users where id = ?').bind(id).first<{
    password_hash: string
    totp_secret: string | null
    totp_pending: string | null
    totp_last_step: number
  }>()

// Step 1 of turning codes on: make a secret and show it (as a QR code in the browser). Not active yet.
twoFactorRoutes.post('/setup', async (c) => {
  const user = requireUser(c)
  const row = await loadRow(c.env.DB, user.id)
  if (row?.totp_secret) fail(409, 'Sign-in codes are already on')
  const secret = newTotpSecret()
  await c.env.DB.prepare('update users set totp_pending = ? where id = ?').bind(secret, user.id).run()
  return c.json({ secret, uri: otpauthUri(user.email, secret) })
})

// Step 2: the person proves their app works by typing a code. Then it turns on and recovery codes are shown once.
twoFactorRoutes.post('/enable', async (c) => {
  const user = requireUser(c)
  const { code } = await body(c, codeSchema)
  const key = `2fa:${user.id}`
  if (await tooMany(c.env.DB, key, MAX_WRONG, WINDOW)) fail(429, 'Too many wrong codes. Please wait 15 minutes and try again.')
  const row = await loadRow(c.env.DB, user.id)
  if (row?.totp_secret) fail(409, 'Sign-in codes are already on')
  if (!row?.totp_pending) fail(400, 'Start again: ask for a new QR code')
  const step = await matchTotp(row.totp_pending, normaliseCode(code))
  if (step === null) {
    await recordHit(c.env.DB, key)
    fail(400, 'That code is not right. Check the code in your app and try again.')
  }

  const codes = Array.from({ length: RECOVERY_CODES }, newRecoveryCode)
  await c.env.DB.batch([
    c.env.DB.prepare('update users set totp_secret = totp_pending, totp_pending = null, totp_last_step = ? where id = ?').bind(step, user.id),
    c.env.DB.prepare('delete from recovery_codes where user_id = ?').bind(user.id),
    ...(await Promise.all(
      codes.map(async (code) =>
        c.env.DB.prepare('insert into recovery_codes (user_id, code_hash) values (?, ?)').bind(user.id, await hashToken(normaliseCode(code))),
      ),
    )),
  ])
  return c.json({ recoveryCodes: codes })
})

// Turning codes off needs the password and a current code, so a borrowed, signed-in phone cannot do it.
twoFactorRoutes.post('/disable', async (c) => {
  const user = requireUser(c)
  const { password, code } = await body(c, confirmSchema)
  const key = `2fa:${user.id}`
  if (await tooMany(c.env.DB, key, MAX_WRONG, WINDOW)) fail(429, 'Too many wrong attempts. Please wait 15 minutes and try again.')
  const row = await loadRow(c.env.DB, user.id)
  if (!row?.totp_secret) fail(400, 'Sign-in codes are not on')
  if (!(await verifyPassword(password, row.password_hash)) || !(await checkSecondFactor(c.env.DB, user.id, row, code))) {
    await recordHit(c.env.DB, key)
    fail(400, 'The password or code is not right')
  }
  await c.env.DB.batch([
    c.env.DB.prepare('update users set totp_secret = null, totp_pending = null, totp_last_step = 0 where id = ?').bind(user.id),
    c.env.DB.prepare('delete from recovery_codes where user_id = ?').bind(user.id),
  ])
  return c.json({ ok: true })
})

twoFactorRoutes.get('/recovery-codes', async (c) => {
  const user = requireUser(c)
  const row = await c.env.DB.prepare('select count(*) as n from recovery_codes where user_id = ? and used_at is null').bind(user.id).first<{ n: number }>()
  return c.json({ remaining: row?.n ?? 0 })
})
