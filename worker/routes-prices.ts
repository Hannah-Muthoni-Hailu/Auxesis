import { Hono } from 'hono'
import { sendSms, smsConfigured } from './sms.ts'
import { newSecretToken, hashToken, requireStaff, throttleForm } from './session.ts'
import type { AppEnv, Env } from './types.ts'
import { verifyHuman } from './turnstile.ts'
import { body, cancelAlertSchema, cropSchema, fail, normaliseKenyanMobile, priceAlertSchema, setPriceSchema, unitFor } from './validation.ts'

const MAX_ACTIVE_PER_PHONE = 5
const MAX_TEXTS_PER_UPDATE = 50
const KEEP_SENT_DAYS = 30

interface FiredAlert {
  id: string
  crop: string
  phone: string
  direction: 'above' | 'below'
  target_kes: number
}

const has = (price: number, direction: string, target: number) => (direction === 'above' ? price >= target : price <= target)

export const priceRoutes = new Hono<AppEnv>()

// Public: the current guide prices.
priceRoutes.get('/market-prices', async (c) => {
  const { results } = await c.env.DB.prepare('select crop, price_kes, previous_price, unit, updated_at from market_prices order by crop').all()
  return c.json(results)
})

// Staff: set a crop's price. Any alert that this price satisfies fires, once.
priceRoutes.put('/market-prices/:crop', async (c) => {
  const user = requireStaff(c)
  const parsedCrop = cropSchema.safeParse(c.req.param('crop'))
  if (!parsedCrop.success) fail(404, 'Unknown crop')
  const crop = parsedCrop.data
  const { price_kes } = await body(c, setPriceSchema)
  const now = new Date().toISOString()

  await c.env.DB.prepare(
    `insert into market_prices (crop, price_kes, unit, updated_at, updated_by) values (?, ?, ?, ?, ?)
     on conflict (crop) do update set
       previous_price = case when price_kes <> excluded.price_kes then price_kes else previous_price end,
       price_kes = excluded.price_kes, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
  ).bind(crop, price_kes, unitFor(crop), now, user.id).run()

  // Fire the alerts this price satisfies, and remove the phone numbers of old, already-sent ones.
  const fired = (
    await c.env.DB.prepare(
      `update price_alerts set status = 'triggered', price_at_trigger = ?1, triggered_at = ?2
       where crop = ?3 and status = 'active'
         and ((direction = 'above' and ?1 >= target_kes) or (direction = 'below' and ?1 <= target_kes))
       returning id, crop, phone, direction, target_kes`,
    ).bind(price_kes, now, crop).all<FiredAlert>()
  ).results
  await c.env.DB.prepare(`delete from price_alerts where status = 'triggered' and notified_at is not null and notified_at < ?`)
    .bind(new Date(Date.now() - KEEP_SENT_DAYS * 86_400_000).toISOString()).run()

  const sent = await sendTexts(c.env, new URL(c.req.url).origin, fired.slice(0, MAX_TEXTS_PER_UPDATE), price_kes, unitFor(crop))
  const row = await c.env.DB.prepare('select crop, price_kes, previous_price, unit, updated_at from market_prices where crop = ?').bind(crop).first()
  return c.json({ ...row, fired: fired.length, texted: sent, waiting: fired.length - sent })
})

async function sendTexts(env: Env, origin: string, alerts: FiredAlert[], price: number, unit: string) {
  if (!smsConfigured(env)) return 0
  let sent = 0
  for (let i = 0; i < alerts.length; i += 10) {
    const results = await Promise.all(
      alerts.slice(i, i + 10).map(async (a) => {
        const text = `Auxesis: ${a.crop} is now KSh ${price}/${unit}, ${a.direction} your KSh ${a.target_kes} alert. See prices: ${origin}/tracker`
        if (!(await sendSms(env, a.phone, text))) return false
        await env.DB.prepare(`update price_alerts set notified_at = ?, notified_via = 'sms' where id = ?`).bind(new Date().toISOString(), a.id).run()
        return true
      }),
    )
    sent += results.filter(Boolean).length
  }
  return sent
}

// Public: ask to be told when a price moves. No account; the cancel link is shown once.
priceRoutes.post('/price-alerts', async (c) => {
  await throttleForm(c)
  await verifyHuman(c)
  const d = await body(c, priceAlertSchema)
  const phone = normaliseKenyanMobile(d.phone)!

  const current = await c.env.DB.prepare('select price_kes, unit from market_prices where crop = ?').bind(d.crop).first<{ price_kes: number; unit: string }>()
  if (!current) fail(400, `We have not published a price for ${d.crop} yet, so an alert cannot be set. Please check back soon.`)
  if (has(current.price_kes, d.direction, d.target_kes)) {
    fail(400, `${d.crop} is already KSh ${current.price_kes} per ${current.unit}, so it is already ${d.direction} KSh ${d.target_kes}. Choose a ${d.direction === 'above' ? 'higher' : 'lower'} price.`)
  }

  const active = await c.env.DB.prepare(`select crop, direction from price_alerts where phone = ? and status = 'active'`).bind(phone).all<{ crop: string; direction: string }>()
  if (active.results.some((a) => a.crop === d.crop && a.direction === d.direction)) fail(409, 'You already have this alert.')
  if (active.results.length >= MAX_ACTIVE_PER_PHONE) fail(400, `You can have up to ${MAX_ACTIVE_PER_PHONE} alerts at a time. Cancel one first.`)

  const token = newSecretToken()
  const id = crypto.randomUUID()
  await c.env.DB.prepare('insert into price_alerts (id, crop, direction, target_kes, phone, token_hash) values (?, ?, ?, ?, ?, ?)')
    .bind(id, d.crop, d.direction, d.target_kes, phone, await hashToken(token)).run()
  return c.json({ id, cancelToken: token }, 201)
})

// Public: cancel with the secret from the cancel link. The row, and the phone number in it, is deleted.
priceRoutes.post('/price-alerts/cancel', async (c) => {
  await throttleForm(c)
  const { token } = await body(c, cancelAlertSchema)
  const result = await c.env.DB.prepare('delete from price_alerts where token_hash = ?').bind(await hashToken(token)).run()
  if (!result.meta.changes) fail(404, 'That cancel link is not valid, or the alert was already cancelled or sent.')
  return c.json({ ok: true })
})

// ---- Staff: see alerts (they contain phone numbers), send the unsent ones, remove them.

priceRoutes.get('/price-alerts', async (c) => {
  requireStaff(c)
  const { results } = await c.env.DB.prepare(
    `select id, crop, direction, target_kes, phone, status, price_at_trigger, triggered_at, notified_at, notified_via, created_at
     from price_alerts order by created_at desc limit 500`,
  ).all()
  return c.json({ smsConfigured: smsConfigured(c.env), alerts: results })
})

priceRoutes.post('/price-alerts/:id/sent', async (c) => {
  requireStaff(c)
  const result = await c.env.DB.prepare(
    `update price_alerts set notified_at = ?, notified_via = 'manual' where id = ? and status = 'triggered' and notified_at is null`,
  ).bind(new Date().toISOString(), c.req.param('id')).run()
  if (!result.meta.changes) fail(404, 'No waiting alert with that id')
  return c.json({ ok: true })
})

priceRoutes.delete('/price-alerts/:id', async (c) => {
  requireStaff(c)
  const result = await c.env.DB.prepare('delete from price_alerts where id = ?').bind(c.req.param('id')).run()
  if (!result.meta.changes) fail(404, 'Alert not found')
  return c.json({ ok: true })
})
