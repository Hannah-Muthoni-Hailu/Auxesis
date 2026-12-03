import { Hono } from 'hono'
import { canUseFarm, requireStaff, requireUser } from './session.ts'
import { STAGES, type AppEnv, type SessionUser, type Stage } from './types.ts'
import { batchCreateSchema, batchUpdateSchema, body, clean, fail } from './validation.ts'

const COLUMNS = [
  'farm_id', 'crop', 'variety', 'stage', 'planted_on', 'expected_harvest', 'harvested_on',
  'market_ready_on', 'quantity_kg', 'grade', 'block', 'notes', 'featured', 'sold_out',
] as const

const WITH_FARM = `select b.*, f.name as f_name, f.county as f_county, f.farmer as f_farmer, f.is_own_farm as f_own
  from production_batches b join farms f on f.id = b.farm_id`

type Row = Record<string, unknown>

// The shape the website already expects: true/false flags and the farm nested inside.
function shape(r: Row) {
  const { f_name, f_county, f_farmer, f_own, ...batch } = r
  return {
    ...batch,
    featured: r.featured === 1,
    sold_out: r.sold_out === 1,
    farms: { id: r.farm_id, name: f_name, county: f_county, farmer: f_farmer, is_own_farm: f_own === 1 },
  }
}

// Today's date in Kenya (UTC+3), so a batch moved late in the evening gets the right day.
const today = () => new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10)

function stageDate(stage: Stage, b: Row) {
  if (stage === 'planted') return b.planted_on as string
  if (stage === 'harvested') return (b.harvested_on as string | null) ?? today()
  if (stage === 'ready_for_market') return (b.market_ready_on as string | null) ?? today()
  return today()
}

const upsertEvent = (db: D1Database, batchId: string, stage: Stage, date: string) =>
  db
    .prepare(
      `insert into batch_events (id, batch_id, stage, occurred_on) values (?, ?, ?, ?)
       on conflict (batch_id, stage) do update set occurred_on = excluded.occurred_on`,
    )
    .bind(crypto.randomUUID(), batchId, stage, date)

const toDb = (v: unknown) => (typeof v === 'boolean' ? Number(v) : (v ?? null))

const STAFF_FLAGS = 'Only Auxesis staff can feature a batch or mark it sold out'
const NOT_ALLOWED = 'You are not allowed to change this batch.'

async function farmExists(db: D1Database, id: string) {
  return Boolean(await db.prepare('select 1 as ok from farms where id = ?').bind(id).first())
}

export const batchRoutes = new Hono<AppEnv>()

// Public: the tracker.
batchRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(`${WITH_FARM} order by b.planted_on desc, b.created_at desc`).all<Row>()
  return c.json(results.map(shape))
})

// Public: batches staff chose to feature, ready for market and not sold out.
batchRoutes.get('/featured', async (c) => {
  const { results } = await c.env.DB.prepare(
    `${WITH_FARM} where b.featured = 1 and b.sold_out = 0 and b.stage = 'ready_for_market' order by b.market_ready_on desc`,
  ).all<Row>()
  return c.json(results.map(shape))
})

// Public: one batch by its code, with the dates it reached each stage. null when there is no such batch.
batchRoutes.get('/by-code/:code', async (c) => {
  const row = await c.env.DB.prepare(`${WITH_FARM} where b.batch_code = ?`).bind(c.req.param('code')).first<Row>()
  if (!row) return c.json(null)
  const events = await c.env.DB.prepare('select id, batch_id, stage, occurred_on from batch_events where batch_id = ?').bind(row.id).all()
  return c.json({ ...shape(row), batch_events: events.results })
})

function checkFlags(user: SessionUser, changes: Row, current?: Row) {
  for (const flag of ['featured', 'sold_out'] as const) {
    if (changes[flag] === undefined || user.isStaff) continue
    if (current === undefined ? changes[flag] === true : changes[flag] !== (current[flag] === 1)) fail(403, STAFF_FLAGS)
  }
}

batchRoutes.post('/', async (c) => {
  const user = requireUser(c)
  const data = clean(await body(c, batchCreateSchema))
  const farmId = data.farm_id as string
  if (!canUseFarm(user, farmId)) fail(403, NOT_ALLOWED)
  checkFlags(user, data)
  if (!(await farmExists(c.env.DB, farmId))) fail(400, 'That farm does not exist')

  const stage = (data.stage as Stage | undefined) ?? 'planted'
  const id = crypto.randomUUID()

  // Codes look like AUX-KAR-100: the first three letters of the farm name plus a running number.
  const farm = await c.env.DB.prepare('select name from farms where id = ?').bind(farmId).first<{ name: string }>()
  const abbr = (farm?.name ?? '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'FRM'
  const counter = await c.env.DB.prepare(
    `insert into counters (name, value) values ('batch_code', 100)
     on conflict (name) do update set value = value + 1 returning value`,
  ).first<{ value: number }>()
  const batchCode = `AUX-${abbr}-${String(counter!.value).padStart(3, '0')}`

  const values: Row = { ...data, stage, batch_code: batchCode }
  const cols = ['id', 'batch_code', ...COLUMNS.filter((k) => k in values)]
  const args = cols.map((k) => (k === 'id' ? id : toDb(values[k])))
  await c.env.DB.batch([
    c.env.DB.prepare(`insert into production_batches (${cols.join(', ')}) values (${cols.map(() => '?').join(', ')})`).bind(...args),
    upsertEvent(c.env.DB, id, 'planted', data.planted_on as string),
    upsertEvent(c.env.DB, id, stage, stageDate(stage, values)),
  ])
  return c.json({ id, batch_code: batchCode }, 201)
})

batchRoutes.patch('/:id', async (c) => {
  const user = requireUser(c)
  const id = c.req.param('id')
  const current = await c.env.DB.prepare('select * from production_batches where id = ?').bind(id).first<Row>()
  if (!current) fail(404, 'Batch not found')
  if (!canUseFarm(user, current.farm_id as string)) fail(403, NOT_ALLOWED)

  const changes = clean(await body(c, batchUpdateSchema))
  checkFlags(user, changes, current)
  if (changes.farm_id !== undefined && changes.farm_id !== current.farm_id) {
    if (!canUseFarm(user, changes.farm_id as string)) fail(403, NOT_ALLOWED)
    if (!(await farmExists(c.env.DB, changes.farm_id as string))) fail(400, 'That farm does not exist')
  }

  const next: Row = { ...current, ...changes }
  const statements = [
    c.env.DB.prepare(`update production_batches set ${COLUMNS.map((k) => `${k} = ?`).join(', ')} where id = ?`).bind(
      ...COLUMNS.map((k) => toDb(next[k])),
      id,
    ),
  ]

  // A change of stage is written to the batch's history. Moving back removes the later stages.
  if (next.stage !== current.stage) {
    const later = STAGES.slice(STAGES.indexOf(next.stage as Stage) + 1)
    statements.push(
      c.env.DB.prepare(`delete from batch_events where batch_id = ? and stage in (${later.map(() => '?').join(', ')})`).bind(id, ...later),
      upsertEvent(c.env.DB, id, next.stage as Stage, stageDate(next.stage as Stage, next)),
    )
  }
  await c.env.DB.batch(statements)
  return c.json({ id })
})

batchRoutes.delete('/:id', async (c) => {
  requireStaff(c)
  const result = await c.env.DB.prepare('delete from production_batches where id = ?').bind(c.req.param('id')).run()
  if (!result.meta.changes) fail(404, 'Batch not found')
  return c.json({ ok: true })
})
