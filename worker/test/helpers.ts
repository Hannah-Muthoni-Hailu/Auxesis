import fs from 'node:fs'
import path from 'node:path'
import { createApp } from '../app.ts'
import { hashPassword } from '../password.ts'
import { TestD1 } from './d1.ts'

export const PASSWORD = 'correct-horse-battery'
const hashPromise = hashPassword(PASSWORD)

// Every migration, in order, exactly as Cloudflare applies them.
const migrationsDir = path.join(import.meta.dirname, '../../migrations')
const migrations = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
  .join('\n')

export type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

// One browser: it keeps the sign-in cookie between requests, like a real visitor.
export class Client {
  cookie = ''
  private app: ReturnType<typeof createApp>
  private db: TestD1
  private env: Record<string, string>

  constructor(app: ReturnType<typeof createApp>, db: TestD1, env: Record<string, string> = {}) {
    this.app = app
    this.db = db
    this.env = env
  }

  async call(method: string, url: string, json?: unknown, headers: Record<string, string> = {}) {
    const res = await this.app.request(
      url,
      {
        method,
        headers: { ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...(this.cookie ? { cookie: this.cookie } : {}), ...headers },
        body: json !== undefined ? JSON.stringify(json) : undefined,
      },
      { DB: this.db, ...this.env },
    )
    const set = res.headers.get('set-cookie')
    if (set) this.cookie = set.startsWith('aux_session=;') || /max-age=0/i.test(set) ? '' : set.split(';')[0]
    const data = (await res.json().catch(() => null)) as Json | null
    return { status: res.status, data }
  }
  get = (url: string) => this.call('GET', url)
  post = (url: string, json?: unknown, headers?: Record<string, string>) => this.call('POST', url, json ?? {}, headers)
  patch = (url: string, json: unknown) => this.call('PATCH', url, json)
  del = (url: string) => this.call('DELETE', url)

  async signIn(email: string, password = PASSWORD) {
    const r = await this.post('/api/auth/login', { email, password })
    if (r.status !== 200) throw new Error(`Sign-in failed for ${email}: ${JSON.stringify(r.data)}`)
    return r
  }
}

export async function setupWorld(env: Record<string, string> = {}) {
  const db = new TestD1()
  db.exec(migrations)
  const app = createApp()
  const hash = await hashPromise

  const addUser = (id: string, email: string, staff = false) =>
    db.prepare('insert into users (id, email, password_hash, is_staff) values (?, ?, ?, ?)').bind(id, email, hash, staff ? 1 : 0).run()
  await addUser('u-staff', 'staff@auxesis.test', true)
  await addUser('u-a', 'farmer.a@auxesis.test')
  await addUser('u-b', 'farmer.b@auxesis.test')

  await db.batch([
    db.prepare("insert into farms (id, name, county, is_own_farm) values ('farm-a', 'Sample Grower A', 'Kirinyaga', 0)"),
    db.prepare("insert into farms (id, name, county, is_own_farm) values ('farm-b', 'Sample Grower B', 'Nakuru', 0)"),
    db.prepare("insert into farm_members (user_id, farm_id) values ('u-a', 'farm-a')"),
    db.prepare("insert into farm_members (user_id, farm_id) values ('u-b', 'farm-b')"),
    db.prepare(`insert into production_batches (id, farm_id, batch_code, crop, stage, planted_on, harvested_on, market_ready_on, quantity_kg, featured)
      values ('batch-a', 'farm-a', 'AUX-SMA-001', 'Chillies', 'ready_for_market', '2026-08-01', '2026-10-01', '2026-10-05', 500, 1)`),
    db.prepare(`insert into production_batches (id, farm_id, batch_code, crop, stage, planted_on, quantity_kg)
      values ('batch-b', 'farm-b', 'AUX-SMB-001', 'Butternuts', 'growing', '2026-09-01', 900)`),
    db.prepare("insert into batch_events (batch_id, stage, occurred_on) values ('batch-a', 'planted', '2026-08-01')"),
  ])

  const client = () => new Client(app, db, env)
  const as = async (email: string) => {
    const c = client()
    await c.signIn(email)
    return c
  }
  return { db, client, staff: () => as('staff@auxesis.test'), farmerA: () => as('farmer.a@auxesis.test'), farmerB: () => as('farmer.b@auxesis.test') }
}

export const newBatch = (farm_id: string, extra: Json = {}) => ({
  farm_id,
  crop: 'Red Capsicum',
  variety: 'Admiral F1',
  planted_on: '2026-11-01',
  quantity_kg: 400,
  ...extra,
})
