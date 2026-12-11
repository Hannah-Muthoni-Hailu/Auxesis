export interface Env {
  DB: D1Database
  // Optional: text-message sending through Africa's Talking. Without these, alerts that fire wait in the
  // staff portal to be sent by WhatsApp instead. AT_API_KEY is a secret (npx wrangler secret put AT_API_KEY).
  AT_API_KEY?: string
  AT_USERNAME?: string
  AT_SENDER_ID?: string
  // Optional: Cloudflare Turnstile secret key. A secret (npx wrangler secret put TURNSTILE_SECRET).
  TURNSTILE_SECRET?: string
}

export interface SessionUser {
  id: string
  email: string
  isStaff: boolean
  /** Sign-in codes are switched on for this account. */
  twoFactor: boolean
  /** Farms this account belongs to (farmers). */
  farmIds: string[]
}

export type AppEnv = { Bindings: Env; Variables: { user: SessionUser | null } }

export const STAGES = [
  'planted',
  'growing',
  'harvesting',
  'harvested',
  'grading_packing',
  'ready_for_market',
  'dispatched',
] as const
export type Stage = (typeof STAGES)[number]
