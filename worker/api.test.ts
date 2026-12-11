// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { newBatch, PASSWORD, setupWorld } from './test/helpers.ts'

let w: Awaited<ReturnType<typeof setupWorld>>
beforeEach(async () => {
  w = await setupWorld()
})

describe('sign-in', () => {
  it('signs in, says who you are, and signs out', async () => {
    const c = w.client()
    expect((await c.get('/api/auth/me')).data).toEqual({ user: null, isStaff: false, twoFactor: false, farmIds: [] })
    const login = await c.signIn('farmer.a@auxesis.test')
    expect(login.data).toMatchObject({ isStaff: false, farmIds: ['farm-a'] })
    expect((await c.get('/api/auth/me')).data).toMatchObject({ user: { email: 'farmer.a@auxesis.test' } })
    await c.post('/api/auth/logout')
    expect((await c.get('/api/auth/me')).data?.user).toBeNull()
  })

  it('treats email as case-insensitive, and never stores the session secret', async () => {
    const c = w.client()
    await c.signIn('STAFF@Auxesis.test')
    const secret = c.cookie.split('=')[1]
    const rows = (await w.db.prepare('select id from sessions').all<{ id: string }>()).results
    expect(rows).toHaveLength(1)
    expect(rows[0].id).not.toBe(secret)
  })

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await w.client().post('/api/auth/login', { email: 'staff@auxesis.test', password: 'nope' })
    const unknown = await w.client().post('/api/auth/login', { email: 'nobody@auxesis.test', password: 'nope' })
    expect(wrong.status).toBe(401)
    expect(unknown.status).toBe(401)
    expect(unknown.data).toEqual(wrong.data)
  })

  it('locks sign-in for a while after repeated failures, even with the right password', async () => {
    const c = w.client()
    for (let i = 0; i < 8; i++) expect((await c.post('/api/auth/login', { email: 'staff@auxesis.test', password: 'bad' })).status).toBe(401)
    expect((await c.post('/api/auth/login', { email: 'staff@auxesis.test', password: PASSWORD })).status).toBe(429)
  })

  it('changing your own password needs the old one and signs out other devices', async () => {
    const phone = await w.farmerA()
    const laptop = await w.farmerA()
    expect((await phone.post('/api/auth/password', { currentPassword: 'wrong', newPassword: 'a-brand-new-password' })).status).toBe(400)
    expect((await phone.post('/api/auth/password', { currentPassword: PASSWORD, newPassword: 'a-brand-new-password' })).status).toBe(200)
    expect((await phone.get('/api/auth/me')).data?.user).not.toBeNull()
    expect((await laptop.get('/api/auth/me')).data?.user).toBeNull()
    expect((await w.client().post('/api/auth/login', { email: 'farmer.a@auxesis.test', password: PASSWORD })).status).toBe(401)
  })

  it('refuses a change made from another website', async () => {
    const c = await w.staff()
    const r = await c.post('/api/farms', { name: 'X', county: 'Y' }, { origin: 'https://evil.example' })
    expect(r.status).toBe(403)
  })
})

describe('what the public can read', () => {
  it('lists batches with their farm and true/false flags', async () => {
    const { data } = await w.client().get('/api/batches')
    expect(data).toHaveLength(2)
    const a = data!.find((b: { id: string }) => b.id === 'batch-a')
    expect(a).toMatchObject({ batch_code: 'AUX-SMA-001', featured: true, sold_out: false, farms: { id: 'farm-a', name: 'Sample Grower A', is_own_farm: false } })
    expect(a).not.toHaveProperty('f_name')
  })

  it('finds a batch by code with its stage dates, or null', async () => {
    const found = await w.client().get('/api/batches/by-code/AUX-SMA-001')
    expect(found.data?.batch_events).toEqual([expect.objectContaining({ stage: 'planted', occurred_on: '2026-08-01' })])
    expect((await w.client().get('/api/batches/by-code/NOPE')).data).toBeNull()
  })

  it('features only ready, unsold, staff-chosen batches', async () => {
    expect((await w.client().get('/api/batches/featured')).data).toHaveLength(1)
    const staff = await w.staff()
    await staff.patch('/api/batches/batch-a', { sold_out: true })
    expect((await w.client().get('/api/batches/featured')).data).toHaveLength(0)
  })

  it('shows journey steps, but only the kind and date of farm inputs', async () => {
    const farmer = await w.farmerA()
    await farmer.post('/api/batches/batch-a/journey-events', { event_type: 'weighed', occurred_on: '2026-10-06', location: 'Karatina', note: 'Scale 2' })
    await farmer.post('/api/batches/batch-a/farm-inputs', { input_type: 'spray', applied_on: '2026-09-01', product: 'SECRET-BRAND', safe_harvest_on: '2026-09-10', note: 'private' })
    const pub = w.client()
    expect((await pub.get('/api/journey/AUX-SMA-001')).data).toEqual([
      { batch_code: 'AUX-SMA-001', event_type: 'weighed', occurred_on: '2026-10-06', location: 'Karatina', note: 'Scale 2' },
    ])
    const inputs = await pub.get('/api/farm-inputs/AUX-SMA-001')
    expect(inputs.data).toEqual([{ batch_code: 'AUX-SMA-001', input_type: 'spray', applied_on: '2026-09-01' }])
    expect(JSON.stringify(inputs.data)).not.toContain('SECRET')
  })

  it('keeps private tables closed to visitors and farmers', async () => {
    const pub = w.client()
    const farmer = await w.farmerA()
    for (const url of ['/api/enquiries', '/api/registrations', '/api/users', '/api/farm-members']) {
      expect((await pub.get(url)).status).toBe(401)
      expect((await farmer.get(url)).status).toBe(403)
    }
    expect((await pub.get('/api/batches/batch-a/records')).status).toBe(401)
  })
})

describe('batches', () => {
  it('lets a farmer add a batch to their own farm, with an automatic code and history', async () => {
    const farmer = await w.farmerA()
    const first = await farmer.post('/api/batches', newBatch('farm-a'))
    expect(first.status).toBe(201)
    expect(first.data?.batch_code).toBe('AUX-SAM-100')
    expect((await farmer.post('/api/batches', newBatch('farm-a'))).data?.batch_code).toBe('AUX-SAM-101')
    const traced = await w.client().get(`/api/batches/by-code/AUX-SAM-100`)
    expect(traced.data).toMatchObject({ stage: 'planted', quantity_kg: 400 })
    expect(traced.data?.batch_events.map((e: { stage: string }) => e.stage)).toEqual(['planted'])
  })

  it('refuses visitors, and farmers on someone else’s farm', async () => {
    expect((await w.client().post('/api/batches', newBatch('farm-a'))).status).toBe(401)
    const farmer = await w.farmerA()
    expect((await farmer.post('/api/batches', newBatch('farm-b'))).status).toBe(403)
    expect((await farmer.patch('/api/batches/batch-b', { quantity_kg: 1 })).status).toBe(403)
  })

  it('stops a farmer moving a batch to another farm, or touching the staff flags', async () => {
    const farmer = await w.farmerA()
    expect((await farmer.patch('/api/batches/batch-a', { farm_id: 'farm-b' })).status).toBe(403)
    expect((await farmer.patch('/api/batches/batch-a', { sold_out: true })).status).toBe(403)
    expect((await farmer.patch('/api/batches/batch-a', { featured: false })).status).toBe(403)
    expect((await farmer.post('/api/batches', newBatch('farm-a', { featured: true }))).status).toBe(403)
    // Sending the flag unchanged is fine, as the edit form does.
    expect((await farmer.patch('/api/batches/batch-a', { featured: true, quantity_kg: 510 })).status).toBe(200)
  })

  it('lets staff manage any batch and the flags', async () => {
    const staff = await w.staff()
    expect((await staff.patch('/api/batches/batch-b', { featured: true, notes: 'Fresh' })).status).toBe(200)
    expect((await staff.post('/api/batches', newBatch('farm-b'))).status).toBe(201)
    const batches = (await w.client().get('/api/batches')).data!
    expect(batches.find((b: { id: string }) => b.id === 'batch-b')).toMatchObject({ featured: true, notes: 'Fresh' })
  })

  it('only staff may delete', async () => {
    const farmer = await w.farmerA()
    expect((await farmer.del('/api/batches/batch-a')).status).toBe(403)
    const staff = await w.staff()
    expect((await staff.del('/api/batches/batch-a')).status).toBe(200)
    expect((await staff.del('/api/batches/batch-a')).status).toBe(404)
    expect(((await w.db.prepare('select count(*) as n from batch_events').first<{ n: number }>()))!.n).toBe(0)
  })

  it('records the date of each new stage, and drops later stages when a batch goes back', async () => {
    const farmer = await w.farmerB()
    await farmer.patch('/api/batches/batch-b', { stage: 'harvesting' })
    await farmer.patch('/api/batches/batch-b', { stage: 'harvested', harvested_on: '2026-11-20' })
    const stages = async () => (await w.client().get('/api/batches/by-code/AUX-SMB-001')).data!.batch_events.map((e: { stage: string; occurred_on: string }) => `${e.stage}:${e.occurred_on}`)
    expect(await stages()).toContain('harvested:2026-11-20')
    await farmer.patch('/api/batches/batch-b', { stage: 'growing' })
    const after = await stages()
    expect(after.some((s: string) => s.startsWith('harvested'))).toBe(false)
    expect(after.some((s: string) => s.startsWith('harvesting'))).toBe(false)
    expect(after.some((s: string) => s.startsWith('growing'))).toBe(true)
  })

  it('rejects bad details', async () => {
    const farmer = await w.farmerA()
    expect((await farmer.post('/api/batches', newBatch('farm-a', { crop: 'Maize' }))).status).toBe(400)
    expect((await farmer.post('/api/batches', newBatch('farm-a', { quantity_kg: -5 }))).status).toBe(400)
    expect((await farmer.post('/api/batches', newBatch('farm-a', { planted_on: 'yesterday' }))).status).toBe(400)
    expect((await farmer.patch('/api/batches/batch-a', { stage: 'sold' })).status).toBe(400)
    expect((await farmer.post('/api/batches', newBatch('no-such-farm'))).status).toBe(403)
    expect((await (await w.staff()).post('/api/batches', newBatch('no-such-farm'))).status).toBe(400)
  })
})

describe('journey and farm input records', () => {
  it('lets a farmer read and write records for their own batches only', async () => {
    const farmer = await w.farmerA()
    expect((await farmer.post('/api/batches/batch-a/journey-events', { event_type: 'packed', occurred_on: '2026-10-07' })).status).toBe(201)
    expect((await farmer.post('/api/batches/batch-b/journey-events', { event_type: 'packed', occurred_on: '2026-10-07' })).status).toBe(403)
    expect((await farmer.get('/api/batches/batch-b/records')).status).toBe(403)
    const mine = await farmer.get('/api/batches/batch-a/records')
    expect(mine.data?.events).toHaveLength(1)
    const staff = await w.staff()
    expect((await staff.get('/api/batches/batch-b/records')).status).toBe(200)
  })

  it('keeps product and safe-harvest details for the owner, and lets them delete records', async () => {
    const farmer = await w.farmerA()
    await farmer.post('/api/batches/batch-a/farm-inputs', { input_type: 'fertiliser', applied_on: '2026-09-01', product: 'CAN', safe_harvest_on: '2026-09-15' })
    const { inputs } = (await farmer.get('/api/batches/batch-a/records')).data!
    expect(inputs[0]).toMatchObject({ product: 'CAN', safe_harvest_on: '2026-09-15' })
    expect((await (await w.farmerB()).del(`/api/farm-inputs/${inputs[0].id}`)).status).toBe(403)
    expect((await farmer.del(`/api/farm-inputs/${inputs[0].id}`)).status).toBe(200)
  })

  it('rejects a safe-harvest date before the application date', async () => {
    const farmer = await w.farmerA()
    const r = await farmer.post('/api/batches/batch-a/farm-inputs', { input_type: 'spray', applied_on: '2026-09-10', safe_harvest_on: '2026-09-01' })
    expect(r.status).toBe(400)
  })
})

describe('forms from the public site', () => {
  const enquiry = { name: 'Wanjiru Kamau', phone: '0712 345 678', crop: 'Red Capsicum' }

  it('accepts an enquiry and a farmer registration from anyone', async () => {
    const pub = w.client()
    expect((await pub.post('/api/enquiries', enquiry)).status).toBe(201)
    expect((await pub.post('/api/registrations', { name: 'Mary', phone: '0700000000', county: 'Nyeri', crops: 'Chillies' })).status).toBe(201)
    const staff = await w.staff()
    expect((await staff.get('/api/enquiries')).data).toEqual([expect.objectContaining({ name: 'Wanjiru Kamau', email: null })])
    expect((await staff.get('/api/registrations')).data).toHaveLength(1)
  })

  it('rejects bad details', async () => {
    const pub = w.client()
    expect((await pub.post('/api/enquiries', { ...enquiry, phone: 'abc' })).status).toBe(400)
    expect((await pub.post('/api/enquiries', { ...enquiry, name: '' })).status).toBe(400)
    expect((await pub.post('/api/enquiries', { ...enquiry, email: 'not-an-email' })).status).toBe(400)
    expect((await pub.post('/api/enquiries', { ...enquiry, message: 'x'.repeat(2001) })).status).toBe(400)
    expect((await pub.post('/api/registrations', { name: 'Mary', phone: '0700000000' })).status).toBe(400)
  })

  it('slows down someone sending many in an hour', async () => {
    const pub = w.client()
    for (let i = 0; i < 10; i++) expect((await pub.post('/api/enquiries', enquiry)).status).toBe(201)
    expect((await pub.post('/api/enquiries', enquiry)).status).toBe(429)
  })

  it('lets only staff delete them', async () => {
    await w.client().post('/api/enquiries', enquiry)
    const staff = await w.staff()
    const [{ id }] = (await staff.get('/api/enquiries')).data as unknown as { id: string }[]
    expect((await (await w.farmerA()).del(`/api/enquiries/${id}`)).status).toBe(403)
    expect((await staff.del(`/api/enquiries/${id}`)).status).toBe(200)
    expect((await staff.del(`/api/enquiries/${id}`)).status).toBe(404)
  })
})

describe('accounts and farms (staff only)', () => {
  it('lets staff create a farmer account linked to a farm, who can then sign in', async () => {
    const staff = await w.staff()
    const made = await staff.post('/api/users', { email: 'New.Farmer@auxesis.test', password: 'temporary-pass-1', farmId: 'farm-b' })
    expect(made.status).toBe(201)
    const farmer = w.client()
    expect((await farmer.signIn('new.farmer@auxesis.test', 'temporary-pass-1')).data).toMatchObject({ isStaff: false, farmIds: ['farm-b'] })
    expect((await farmer.post('/api/batches', newBatch('farm-a'))).status).toBe(403)
    expect((await farmer.post('/api/batches', newBatch('farm-b'))).status).toBe(201)
  })

  it('refuses account creation by farmers, duplicates and weak passwords', async () => {
    expect((await (await w.farmerA()).post('/api/users', { email: 'x@y.test', password: 'long-enough-pw' })).status).toBe(403)
    const staff = await w.staff()
    expect((await staff.post('/api/users', { email: 'STAFF@auxesis.test', password: 'long-enough-pw' })).status).toBe(409)
    expect((await staff.post('/api/users', { email: 'x@y.test', password: 'short' })).status).toBe(400)
    expect((await staff.post('/api/users', { email: 'x@y.test', password: 'long-enough-pw', farmId: 'nope' })).status).toBe(400)
  })

  it('sets a temporary password and signs the person out everywhere', async () => {
    const farmer = await w.farmerA()
    const staff = await w.staff()
    expect((await staff.post('/api/users/u-a/password', { password: 'temporary-pass-2' })).status).toBe(200)
    expect((await farmer.get('/api/auth/me')).data?.user).toBeNull()
    expect((await w.client().post('/api/auth/login', { email: 'farmer.a@auxesis.test', password: PASSWORD })).status).toBe(401)
    expect((await w.client().post('/api/auth/login', { email: 'farmer.a@auxesis.test', password: 'temporary-pass-2' })).status).toBe(200)
    expect((await (await w.farmerB()).post('/api/users/u-a/password', { password: 'temporary-pass-3' })).status).toBe(403)
  })

  it('links and unlinks farmers by email', async () => {
    const staff = await w.staff()
    expect((await staff.post('/api/farms/farm-b/members', { email: 'nobody@auxesis.test' })).status).toBe(404)
    expect((await staff.post('/api/farms/farm-b/members', { email: 'farmer.a@auxesis.test' })).status).toBe(201)
    expect((await staff.post('/api/farms/farm-b/members', { email: 'farmer.a@auxesis.test' })).status).toBe(201)
    const members = (await staff.get('/api/farm-members')).data!
    expect(members.filter((m: { farm_id: string }) => m.farm_id === 'farm-b')).toHaveLength(2)
    expect((await staff.del('/api/farms/farm-b/members/u-a')).status).toBe(200)
    expect((await staff.get('/api/users')).data!.find((u: { id: string }) => u.id === 'u-a').farmIds).toEqual(['farm-a'])
  })

  it('stops staff deleting their own account, and removes the sign-ins of a deleted one', async () => {
    const staff = await w.staff()
    expect((await staff.del('/api/users/u-staff')).status).toBe(400)
    const farmer = await w.farmerA()
    expect((await staff.del('/api/users/u-a')).status).toBe(200)
    expect((await farmer.get('/api/auth/me')).data?.user).toBeNull()
  })

  it('manages farms, and will not delete one that still has batches', async () => {
    const staff = await w.staff()
    const made = await staff.post('/api/farms', { name: 'New Farm', county: 'Meru', is_own_farm: true })
    expect(made.status).toBe(201)
    expect((await w.client().get('/api/farms')).data).toHaveLength(3)
    expect((await staff.del('/api/farms/farm-a')).status).toBe(409)
    expect((await staff.del(`/api/farms/${made.data!.id}`)).status).toBe(200)
    expect((await (await w.farmerA()).post('/api/farms', { name: 'X', county: 'Y' })).status).toBe(403)
  })
})
