import { Hono, type Context } from 'hono'
import { canUseFarm, requireUser } from './session.ts'
import type { AppEnv, SessionUser } from './types.ts'
import { body, clean, fail, farmInputSchema, journeyEventSchema } from './validation.ts'

export const recordRoutes = new Hono<AppEnv>()

// ---- Public: only the columns visitors may see.

recordRoutes.get('/journey/:code', async (c) => {
  const { results } = await c.env.DB.prepare(
    `select b.batch_code, e.event_type, e.occurred_on, e.location, e.note
     from batch_journey_events e join production_batches b on b.id = e.batch_id
     where b.batch_code = ? order by e.occurred_on`,
  ).bind(c.req.param('code')).all()
  return c.json(results)
})

// Only the kind and date of each farm input. Product names, safe-harvest dates and notes stay private.
recordRoutes.get('/farm-inputs/:code', async (c) => {
  const { results } = await c.env.DB.prepare(
    `select b.batch_code, i.input_type, i.applied_on
     from farm_inputs i join production_batches b on b.id = i.batch_id
     where b.batch_code = ? order by i.applied_on`,
  ).bind(c.req.param('code')).all()
  return c.json(results)
})

// ---- Staff, and the farmer who owns the batch.

async function ownBatch(c: Context<AppEnv>, batchId: string): Promise<SessionUser> {
  const user = requireUser(c)
  const batch = await c.env.DB.prepare('select farm_id from production_batches where id = ?').bind(batchId).first<{ farm_id: string }>()
  if (!batch) fail(404, 'Batch not found')
  if (!canUseFarm(user, batch.farm_id)) fail(403, 'You are not allowed to see or change this batch.')
  return user
}

recordRoutes.get('/batches/:id/records', async (c) => {
  const id = c.req.param('id')
  await ownBatch(c, id)
  const [events, inputs] = await c.env.DB.batch([
    c.env.DB.prepare('select id, batch_id, event_type, occurred_on, location, note from batch_journey_events where batch_id = ? order by occurred_on').bind(id),
    c.env.DB.prepare('select id, batch_id, input_type, applied_on, product, safe_harvest_on, note from farm_inputs where batch_id = ? order by applied_on').bind(id),
  ])
  return c.json({ events: events.results, inputs: inputs.results })
})

recordRoutes.post('/batches/:id/journey-events', async (c) => {
  const id = c.req.param('id')
  const user = await ownBatch(c, id)
  const d = clean(await body(c, journeyEventSchema))
  await c.env.DB.prepare(
    'insert into batch_journey_events (id, batch_id, event_type, occurred_on, location, note, recorded_by) values (?, ?, ?, ?, ?, ?, ?)',
  ).bind(crypto.randomUUID(), id, d.event_type, d.occurred_on, d.location ?? null, d.note ?? null, user.id).run()
  return c.json({ ok: true }, 201)
})

recordRoutes.post('/batches/:id/farm-inputs', async (c) => {
  const id = c.req.param('id')
  const user = await ownBatch(c, id)
  const d = clean(await body(c, farmInputSchema))
  await c.env.DB.prepare(
    'insert into farm_inputs (id, batch_id, input_type, applied_on, product, safe_harvest_on, note, recorded_by) values (?, ?, ?, ?, ?, ?, ?, ?)',
  ).bind(crypto.randomUUID(), id, d.input_type, d.applied_on, d.product ?? null, d.safe_harvest_on ?? null, d.note ?? null, user.id).run()
  return c.json({ ok: true }, 201)
})

for (const [path, table] of [['journey-events', 'batch_journey_events'], ['farm-inputs', 'farm_inputs']] as const) {
  recordRoutes.delete(`/${path}/:id`, async (c) => {
    const user = requireUser(c)
    const row = await c.env.DB.prepare(
      `select b.farm_id from ${table} r join production_batches b on b.id = r.batch_id where r.id = ?`,
    ).bind(c.req.param('id')).first<{ farm_id: string }>()
    if (!row) fail(404, 'Record not found')
    if (!canUseFarm(user, row.farm_id)) fail(403, 'You cannot remove this record.')
    await c.env.DB.prepare(`delete from ${table} where id = ?`).bind(c.req.param('id')).run()
    return c.json({ ok: true })
  })
}
