import type { Context, MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { AppEnv, SessionUser } from './types.ts'
import { fail } from './validation.ts'

const COOKIE = 'aux_session'
const SESSION_DAYS = 30

export const toHex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
export const hashToken = async (text: string) => toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
export const newSecretToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c]!)

/** Starts a sign-in: stores a hash of a random secret and puts the secret in an HttpOnly cookie. */
export async function startSession(c: Context<AppEnv>, userId: string) {
  const token = newSecretToken()
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000)
  await c.env.DB.batch([
    c.env.DB.prepare('delete from sessions where expires_at < ?').bind(new Date().toISOString()),
    c.env.DB.prepare('insert into sessions (id, user_id, expires_at) values (?, ?, ?)').bind(await hashToken(token), userId, expires.toISOString()),
  ])
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    expires,
  })
}

export async function endSession(c: Context<AppEnv>) {
  const token = getCookie(c, COOKIE)
  if (token) await c.env.DB.prepare('delete from sessions where id = ?').bind(await hashToken(token)).run()
  deleteCookie(c, COOKIE, { path: '/' })
}

export const endAllSessions = (c: Context<AppEnv>, userId: string) =>
  c.env.DB.prepare('delete from sessions where user_id = ?').bind(userId).run()

/** Works out who is signed in (if anyone) and what they may do. */
export const loadUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  let user: SessionUser | null = null
  const token = getCookie(c, COOKIE)
  if (token) {
    const row = await c.env.DB.prepare(
      `select u.id, u.email, u.is_staff, u.totp_secret is not null as two_factor from sessions s join users u on u.id = s.user_id
       where s.id = ? and s.expires_at > ?`,
    )
      .bind(await hashToken(token), new Date().toISOString())
      .first<{ id: string; email: string; is_staff: number; two_factor: number }>()
    if (row) {
      const farms = await c.env.DB.prepare('select farm_id from farm_members where user_id = ?').bind(row.id).all<{ farm_id: string }>()
      user = { id: row.id, email: row.email, isStaff: row.is_staff === 1, twoFactor: row.two_factor === 1, farmIds: farms.results.map((f) => f.farm_id) }
    }
  }
  c.set('user', user)
  await next()
}

export function requireUser(c: Context<AppEnv>): SessionUser {
  return c.get('user') ?? fail(401, 'Sign in to continue')
}

export function requireStaff(c: Context<AppEnv>): SessionUser {
  const user = requireUser(c)
  if (!user.isStaff) fail(403, 'Only Auxesis staff can do this')
  return user
}

/** Staff may use every farm. A farmer may use only the farms they belong to. */
export const canUseFarm = (user: SessionUser, farmId: string) => user.isStaff || user.farmIds.includes(farmId)

// ---- Slowing down guessing and spam

const now = () => Math.floor(Date.now() / 1000)

export async function tooMany(db: D1Database, key: string, limit: number, windowSeconds: number) {
  const row = await db.prepare('select count(*) as n from rate_limits where key = ? and at > ?').bind(key, now() - windowSeconds).first<{ n: number }>()
  return (row?.n ?? 0) >= limit
}

export async function recordHit(db: D1Database, key: string) {
  await db.batch([
    db.prepare('delete from rate_limits where at < ?').bind(now() - 86_400),
    db.prepare('insert into rate_limits (key, at) values (?, ?)').bind(key, now()),
  ])
}

export const clientIp = (c: Context) => c.req.header('cf-connecting-ip') ?? 'unknown'

const FORMS_PER_HOUR = 10

// Anyone may send a public form, but not more than a few an hour from one connection.
export async function throttleForm(c: Context<AppEnv>) {
  const key = `form:${clientIp(c)}`
  if (await tooMany(c.env.DB, key, FORMS_PER_HOUR, 3600)) {
    fail(429, 'Too many messages from this connection. Please try again later, or send us a WhatsApp message.')
  }
  await recordHit(c.env.DB, key)
}
