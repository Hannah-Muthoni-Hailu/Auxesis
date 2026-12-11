import { Hono } from 'hono'
import { requireStaff, throttleForm as throttle } from './session.ts'
import type { AppEnv } from './types.ts'
import { verifyHuman } from './turnstile.ts'
import { body, clean, enquirySchema, fail, registrationSchema } from './validation.ts'

export const formRoutes = new Hono<AppEnv>()

formRoutes.post('/enquiries', async (c) => {
  await throttle(c)
  await verifyHuman(c)
  const d = clean(await body(c, enquirySchema))
  await c.env.DB.prepare(
    'insert into enquiries (id, name, phone, email, crop, quantity, delivery_point, message) values (?, ?, ?, ?, ?, ?, ?, ?)',
  ).bind(crypto.randomUUID(), d.name, d.phone, d.email ?? null, d.crop ?? null, d.quantity ?? null, d.delivery_point ?? null, d.message ?? null).run()
  return c.json({ ok: true }, 201)
})

formRoutes.post('/registrations', async (c) => {
  await throttle(c)
  await verifyHuman(c)
  const d = clean(await body(c, registrationSchema))
  await c.env.DB.prepare(
    'insert into farmer_registrations (id, name, phone, county, crops, volume, message) values (?, ?, ?, ?, ?, ?, ?)',
  ).bind(crypto.randomUUID(), d.name, d.phone, d.county, d.crops, d.volume ?? null, d.message ?? null).run()
  return c.json({ ok: true }, 201)
})

// Staff only: read and delete what was sent.
for (const [path, table] of [['enquiries', 'enquiries'], ['registrations', 'farmer_registrations']] as const) {
  formRoutes.get(`/${path}`, async (c) => {
    requireStaff(c)
    const { results } = await c.env.DB.prepare(`select * from ${table} order by created_at desc`).all()
    return c.json(results)
  })
  formRoutes.delete(`/${path}/:id`, async (c) => {
    requireStaff(c)
    const result = await c.env.DB.prepare(`delete from ${table} where id = ?`).bind(c.req.param('id')).run()
    if (!result.meta.changes) fail(404, 'Not found')
    return c.json({ ok: true })
  })
}
