import type { Env } from './types.ts'

// Optional text messages through Africa's Talking (https://africastalking.com).
// Used only when AT_API_KEY and AT_USERNAME are set on the Worker; otherwise alerts wait for staff to send by WhatsApp.
// An AT_USERNAME of "sandbox" uses their free test service, which sends nothing to real phones.

export const smsConfigured = (env: Env) => Boolean(env.AT_API_KEY && env.AT_USERNAME)

/** Sends one text to a number like 254712345678. Returns true only if the provider accepted it. */
export async function sendSms(env: Env, to: string, message: string): Promise<boolean> {
  if (!env.AT_API_KEY || !env.AT_USERNAME) return false
  const host = env.AT_USERNAME === 'sandbox' ? 'api.sandbox.africastalking.com' : 'api.africastalking.com'
  const body = new URLSearchParams({ username: env.AT_USERNAME, to: `+${to}`, message })
  if (env.AT_SENDER_ID) body.set('from', env.AT_SENDER_ID)
  try {
    const res = await fetch(`https://${host}/version1/messaging`, {
      method: 'POST',
      headers: { apiKey: env.AT_API_KEY, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return false
    const data = (await res.json()) as { SMSMessageData?: { Recipients?: { status?: string; statusCode?: number }[] } }
    const r = data.SMSMessageData?.Recipients?.[0]
    // 100 processed, 101 sent, 102 queued
    return r?.status === 'Success' || [100, 101, 102].includes(r?.statusCode ?? 0)
  } catch {
    return false // never put the phone number or key in a log line
  }
}
