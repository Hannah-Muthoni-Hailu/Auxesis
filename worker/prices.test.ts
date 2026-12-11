// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PASSWORD, setupWorld } from './test/helpers.ts'

let w: Awaited<ReturnType<typeof setupWorld>>
beforeEach(async () => {
  w = await setupWorld()
})
afterEach(() => vi.unstubAllGlobals())

const setPrice = async (crop: string, price: number) => (await w.staff()).call('PUT', `/api/market-prices/${encodeURIComponent(crop)}`, { price_kes: price })
const alert = (over: Record<string, unknown> = {}) => ({ crop: 'Red Capsicum', direction: 'above', target_kes: 150, phone: '0712 345 678', ...over })
const rows = async (sql: string) => (await w.db.prepare(sql).all<Record<string, unknown>>()).results

describe('market prices', () => {
  it('shows nothing until staff set a price, then shows it to everyone', async () => {
    expect((await w.client().get('/api/market-prices')).data).toEqual([])
    const set = await setPrice('Red Capsicum', 120)
    expect(set.status).toBe(200)
    expect(set.data).toMatchObject({ crop: 'Red Capsicum', price_kes: 120, previous_price: null, unit: 'kg' })
    expect((await w.client().get('/api/market-prices')).data).toEqual([expect.objectContaining({ crop: 'Red Capsicum', price_kes: 120 })])
  })

  it('remembers the previous price only when the price changes, and counts butternuts per piece', async () => {
    await setPrice('Red Capsicum', 100)
    await setPrice('Red Capsicum', 120)
    await setPrice('Red Capsicum', 120)
    expect(((await w.client().get('/api/market-prices')).data as { previous_price: number }[])[0].previous_price).toBe(100)
    expect((await setPrice('Butternuts', 80)).data).toMatchObject({ unit: 'piece' })
  })

  it('lets only staff set prices, and rejects nonsense', async () => {
    const put = (c: Awaited<ReturnType<typeof w.farmerA>>, body: unknown, crop = 'Chillies') => c.call('PUT', `/api/market-prices/${crop}`, body)
    expect((await put(w.client(), { price_kes: 50 })).status).toBe(401)
    expect((await put(await w.farmerA(), { price_kes: 50 })).status).toBe(403)
    const staff = await w.staff()
    for (const bad of [{ price_kes: 0 }, { price_kes: 100001 }, { price_kes: 12.5 }, { price_kes: '50' }, {}]) {
      expect((await put(staff, bad)).status).toBe(400)
    }
    expect((await put(staff, { price_kes: 50 }, 'Maize')).status).toBe(404)
  })
})

describe('setting a price alert', () => {
  beforeEach(async () => {
    await setPrice('Red Capsicum', 120)
  })

  it('saves the alert with a tidy phone number, and gives back a cancel secret once', async () => {
    const r = await w.client().post('/api/price-alerts', alert())
    expect(r.status).toBe(201)
    expect(r.data?.cancelToken.length).toBeGreaterThan(20)
    const [row] = await rows('select * from price_alerts')
    expect(row).toMatchObject({ crop: 'Red Capsicum', direction: 'above', target_kes: 150, phone: '254712345678', status: 'active' })
    expect(JSON.stringify(row)).not.toContain(r.data?.cancelToken)
  })

  it.each([
    ['0712345678', '254712345678'],
    ['+254 712-345-678', '254712345678'],
    ['254112345678', '254112345678'],
    ['712345678', '254712345678'],
  ])('accepts %s', async (input, stored) => {
    expect((await w.client().post('/api/price-alerts', alert({ phone: input }))).status).toBe(201)
    expect((await rows('select phone from price_alerts'))[0].phone).toBe(stored)
  })

  it('refuses numbers that are not Kenyan mobiles, so nobody can run up international texts', async () => {
    for (const phone of ['+14155550123', '0212345678', '12345', 'abc', '+254712345678901']) {
      expect((await w.client().post('/api/price-alerts', alert({ phone }))).status).toBe(400)
    }
    expect(await rows('select * from price_alerts')).toHaveLength(0)
  })

  it('needs a published price, and a target the price has not already passed', async () => {
    expect((await w.client().post('/api/price-alerts', alert({ crop: 'Chillies' }))).data?.error).toMatch(/not published a price/)
    const already = await w.client().post('/api/price-alerts', alert({ target_kes: 100 }))
    expect(already.status).toBe(400)
    expect(already.data?.error).toMatch(/already.*above KSh 100/)
    expect((await w.client().post('/api/price-alerts', alert({ direction: 'below', target_kes: 130 }))).status).toBe(400)
    expect((await w.client().post('/api/price-alerts', alert({ direction: 'below', target_kes: 90 }))).status).toBe(201)
  })

  it('rejects bad details', async () => {
    for (const bad of [{ crop: 'Maize' }, { direction: 'sideways' }, { target_kes: 0 }, { target_kes: 1.5 }, { target_kes: 'x' }]) {
      expect((await w.client().post('/api/price-alerts', alert(bad))).status).toBe(400)
    }
  })

  it('refuses a duplicate, and more than five alerts for one phone', async () => {
    const c = w.client()
    expect((await c.post('/api/price-alerts', alert())).status).toBe(201)
    expect((await c.post('/api/price-alerts', alert({ target_kes: 200 }))).status).toBe(409)
    for (const crop of ['Chillies', 'Zucchini', 'Broccoli', 'Cauliflower']) {
      await setPrice(crop, 100)
      expect((await c.post('/api/price-alerts', alert({ crop, target_kes: 500 }))).status).toBe(201)
    }
    await setPrice('Butternuts', 80)
    const sixth = await c.post('/api/price-alerts', alert({ crop: 'Butternuts', target_kes: 200 }))
    expect(sixth.status).toBe(400)
    expect(sixth.data?.error).toMatch(/up to 5 alerts/)
    // A different phone is unaffected.
    expect((await w.client().post('/api/price-alerts', alert({ crop: 'Butternuts', target_kes: 200, phone: '0700000001' }))).status).toBe(201)
  })

  it('slows down someone creating many from one connection', async () => {
    const c = w.client()
    for (let i = 0; i < 10; i++) await c.post('/api/price-alerts', alert({ phone: `07000000${String(i).padStart(2, '0')}`, target_kes: 150 + i }))
    expect((await c.post('/api/price-alerts', alert({ phone: '0799999999' }))).status).toBe(429)
  })
})

describe('when a price reaches an alert', () => {
  beforeEach(async () => {
    await setPrice('Red Capsicum', 120)
    await setPrice('Chillies', 300)
  })
  const make = (over: Record<string, unknown> = {}, phone = '0712345678') => w.client().post('/api/price-alerts', alert({ phone, ...over }))

  it('fires "above" alerts at or over the target, "below" alerts at or under it, and leaves the rest', async () => {
    await make({ direction: 'above', target_kes: 150 }, '0700000001')
    await make({ direction: 'above', target_kes: 200 }, '0700000002')
    await make({ direction: 'below', target_kes: 90 }, '0700000003')
    await make({ direction: 'below', target_kes: 50 }, '0700000004')
    await make({ crop: 'Chillies', direction: 'above', target_kes: 310 }, '0700000005')

    const up = await setPrice('Red Capsicum', 150)
    expect(up.data).toMatchObject({ fired: 1, texted: 0, waiting: 1 })
    const down = await setPrice('Red Capsicum', 90)
    expect(down.data).toMatchObject({ fired: 1 })

    const state = Object.fromEntries((await rows('select phone, status, price_at_trigger from price_alerts')).map((r) => [r.phone, [r.status, r.price_at_trigger]]))
    expect(state).toEqual({
      '254700000001': ['triggered', 150],
      '254700000002': ['active', null],
      '254700000003': ['triggered', 90],
      '254700000004': ['active', null],
      '254700000005': ['active', null],
    })
  })

  it('fires each alert only once', async () => {
    await make({ target_kes: 150 })
    expect((await setPrice('Red Capsicum', 160)).data).toMatchObject({ fired: 1 })
    expect((await setPrice('Red Capsicum', 170)).data).toMatchObject({ fired: 0 })
  })

  it('does not fire for a price that is only set, not moved to the target', async () => {
    await make({ target_kes: 150 })
    expect((await setPrice('Red Capsicum', 149)).data).toMatchObject({ fired: 0 })
  })

  it('removes the phone numbers of alerts that were sent over 30 days ago', async () => {
    await make({ target_kes: 150 })
    await setPrice('Red Capsicum', 160)
    const [{ id }] = await rows('select id from price_alerts')
    const old = new Date(Date.now() - 31 * 86_400_000).toISOString()
    await w.db.prepare(`update price_alerts set notified_at = ?, notified_via = 'manual' where id = ?`).bind(old, String(id)).run()
    await setPrice('Chillies', 310)
    expect(await rows('select * from price_alerts')).toHaveLength(0)
  })
})

describe('cancelling an alert', () => {
  beforeEach(async () => {
    await setPrice('Red Capsicum', 120)
  })

  it('deletes the alert, and the phone number with it, using the secret from the link', async () => {
    const { data } = await w.client().post('/api/price-alerts', alert())
    expect((await w.client().post('/api/price-alerts/cancel', { token: 'not-a-real-token-at-all' })).status).toBe(404)
    expect(await rows('select * from price_alerts')).toHaveLength(1)
    expect((await w.client().post('/api/price-alerts/cancel', { token: data!.cancelToken })).status).toBe(200)
    expect(await rows('select * from price_alerts')).toHaveLength(0)
    expect((await w.client().post('/api/price-alerts/cancel', { token: data!.cancelToken })).status).toBe(404)
  })
})

describe('staff handling of alerts', () => {
  beforeEach(async () => {
    await setPrice('Red Capsicum', 120)
    await w.client().post('/api/price-alerts', alert())
    await setPrice('Red Capsicum', 160)
  })

  it('keeps phone numbers away from visitors and farmers', async () => {
    expect((await w.client().get('/api/price-alerts')).status).toBe(401)
    expect((await (await w.farmerA()).get('/api/price-alerts')).status).toBe(403)
    const staff = await w.staff()
    const { data } = await staff.get('/api/price-alerts')
    expect(data).toMatchObject({ smsConfigured: false })
    expect(data?.alerts[0]).toMatchObject({ phone: '254712345678', status: 'triggered', notified_at: null })
    expect(data?.alerts[0]).not.toHaveProperty('token_hash')
  })

  it('lets staff mark a waiting alert as sent (once), and delete alerts', async () => {
    const staff = await w.staff()
    const id = (await staff.get('/api/price-alerts')).data!.alerts[0].id
    expect((await (await w.farmerA()).post(`/api/price-alerts/${id}/sent`)).status).toBe(403)
    expect((await staff.post(`/api/price-alerts/${id}/sent`)).status).toBe(200)
    expect((await staff.post(`/api/price-alerts/${id}/sent`)).status).toBe(404)
    expect((await staff.get('/api/price-alerts')).data!.alerts[0]).toMatchObject({ notified_via: 'manual' })
    expect((await staff.del(`/api/price-alerts/${id}`)).status).toBe(200)
    expect((await staff.del(`/api/price-alerts/${id}`)).status).toBe(404)
  })
})

describe('text messages (Africa’s Talking)', () => {
  const sms = { AT_API_KEY: 'test-key', AT_USERNAME: 'myapp', AT_SENDER_ID: 'AUXESIS' }
  const accepted = () => new Response(JSON.stringify({ SMSMessageData: { Recipients: [{ status: 'Success', statusCode: 101 }] } }), { status: 201 })

  async function withSms(extra: Record<string, string> = sms) {
    w = await setupWorld(extra)
    await setPrice('Red Capsicum', 120)
    await w.client().post('/api/price-alerts', alert())
  }

  it('sends nothing when it is not set up, and says alerts are waiting', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await withSms({})
    expect((await setPrice('Red Capsicum', 160)).data).toMatchObject({ fired: 1, texted: 0, waiting: 1 })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends one text per fired alert, correctly addressed, and records that it was sent', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => accepted())
    vi.stubGlobal('fetch', fetchMock)
    await withSms()
    expect((await setPrice('Red Capsicum', 160)).data).toMatchObject({ fired: 1, texted: 1, waiting: 0 })

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.africastalking.com/version1/messaging')
    expect((init.headers as Record<string, string>).apiKey).toBe('test-key')
    const form = new URLSearchParams(String(init.body))
    expect(Object.fromEntries(form)).toMatchObject({ username: 'myapp', to: '+254712345678', from: 'AUXESIS' })
    expect(form.get('message')).toMatch(/^Auxesis: Red Capsicum is now KSh 160\/kg, above your KSh 150 alert\./)
    expect(form.get('message')!.length).toBeLessThanOrEqual(160)
    expect((await rows('select notified_via from price_alerts'))[0].notified_via).toBe('sms')
    expect(((await (await w.staff()).get('/api/price-alerts')).data as { smsConfigured: boolean }).smsConfigured).toBe(true)
  })

  it('uses the free test service when the username is "sandbox"', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => accepted())
    vi.stubGlobal('fetch', fetchMock)
    await withSms({ AT_API_KEY: 'k', AT_USERNAME: 'sandbox' })
    await setPrice('Red Capsicum', 160)
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.sandbox.africastalking.com/version1/messaging')
  })

  it('leaves the alert waiting for staff when the provider refuses or cannot be reached', async () => {
    await withSms()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"error":"bad key"}', { status: 401 })))
    expect((await setPrice('Red Capsicum', 160)).data).toMatchObject({ fired: 1, texted: 0, waiting: 1 })
    expect((await rows('select notified_at from price_alerts'))[0].notified_at).toBeNull()

    await withSms()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')))
    expect((await setPrice('Red Capsicum', 160)).data).toMatchObject({ fired: 1, texted: 0, waiting: 1 })

    await withSms()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ SMSMessageData: { Recipients: [{ status: 'InvalidPhoneNumber', statusCode: 403 }] } }))))
    expect((await setPrice('Red Capsicum', 160)).data).toMatchObject({ texted: 0, waiting: 1 })
  })

  it('never exposes the key or the secret', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => accepted()))
    await withSms()
    const staff = await w.staff()
    const everything = JSON.stringify([(await staff.get('/api/price-alerts')).data, (await w.client().get('/api/market-prices')).data, PASSWORD && ''])
    expect(everything).not.toContain('test-key')
  })
})

describe('Turnstile (are-you-a-person check)', () => {
  const enquiry = { name: 'Test Hotel', phone: '0712345678', message: 'Hello' }
  const verdict = (success: boolean) => vi.fn().mockImplementation(async () => new Response(JSON.stringify({ success })))
  const post = (token?: string) =>
    w.client().call('POST', '/api/enquiries', enquiry, token ? { 'x-turnstile-token': token } : undefined)

  it('is off until the secret is set', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    expect((await post()).status).toBe(201)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('refuses a form with no token, a bad token, or when Cloudflare cannot be reached', async () => {
    w = await setupWorld({ TURNSTILE_SECRET: 'secret' })
    vi.stubGlobal('fetch', verdict(false))
    expect((await post()).status).toBe(400)
    expect((await post('bad')).status).toBe(400)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')))
    expect((await post('whatever')).status).toBe(503)
    expect(await rows('select * from enquiries')).toHaveLength(0)
  })

  it('accepts a good token, sending the secret and token to Cloudflare, on every public form', async () => {
    w = await setupWorld({ TURNSTILE_SECRET: 'secret' })
    const fetchMock = verdict(true)
    vi.stubGlobal('fetch', fetchMock)
    expect((await post('good')).status).toBe(201)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify')
    expect(Object.fromEntries(init.body as URLSearchParams)).toMatchObject({ secret: 'secret', response: 'good' })

    const reg = { name: 'Farmer', phone: '0712345678', county: 'Nyeri', crops: 'Capsicum' }
    expect((await w.client().call('POST', '/api/registrations', reg)).status).toBe(400)
    expect((await w.client().call('POST', '/api/registrations', reg, { 'x-turnstile-token': 'good' })).status).toBe(201)
    expect((await w.client().call('POST', '/api/price-alerts', alert())).status).toBe(400)
  })
})
