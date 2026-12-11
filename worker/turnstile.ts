import type { Context } from 'hono'
import type { AppEnv } from './types.ts'
import { fail } from './validation.ts'

// Cloudflare Turnstile: a free, mostly invisible check that the sender is a person.
// Active only when TURNSTILE_SECRET is set on the Worker; without it forms work as before.
// The website sends the widget's one-time token in the "x-turnstile-token" header.

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export async function verifyHuman(c: Context<AppEnv>) {
  const secret = c.env.TURNSTILE_SECRET
  if (!secret) return

  const token = c.req.header('x-turnstile-token')
  if (!token || token.length > 2048) {
    fail(400, 'Please wait a moment for the security check to finish, then try again.')
  }

  const form = new URLSearchParams({ secret, response: token })
  const ip = c.req.header('cf-connecting-ip')
  if (ip) form.set('remoteip', ip)

  let ok = false
  try {
    const res = await fetch(VERIFY_URL, { method: 'POST', body: form, signal: AbortSignal.timeout(5000) })
    ok = res.ok && ((await res.json()) as { success?: boolean }).success === true
  } catch {
    // Cannot reach Cloudflare: refuse rather than let everything through.
    fail(503, 'We could not run the security check just now. Please try again in a minute.')
  }
  if (!ok) fail(400, 'The security check failed. Please refresh the page and try again.')
}
