export interface Env {
  DB: D1Database
}

export interface SessionUser {
  id: string
  email: string
  isStaff: boolean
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
