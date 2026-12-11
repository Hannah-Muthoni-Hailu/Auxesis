// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { PASSWORD, setupWorld, type Client } from './test/helpers.ts'
import { base32Decode, base32Encode, matchTotp, normaliseCode, totpAt } from './totp.ts'

let w: Awaited<ReturnType<typeof setupWorld>>
beforeEach(async () => {
  w = await setupWorld()
})

const nowStep = () => Math.floor(Date.now() / 30_000)
/** The code the app would show `offset` 30-second steps from now. */
const code = (secret: string, offset = 0) => totpAt(secret, nowStep() + offset)

/** Turns codes on for a signed-in client. Uses the previous time step, leaving this and the next one for signing in. */
async function turnOn(c: Client) {
  const setup = await c.post('/api/auth/2fa/setup')
  const secret = setup.data!.secret as string
  const enabled = await c.post('/api/auth/2fa/enable', { code: await code(secret, -1) })
  return { secret, recoveryCodes: enabled.data!.recoveryCodes as string[], setup, enabled }
}
const password = (email: string) => w.client().post('/api/auth/login', { email, password: PASSWORD })

describe('the code maths (RFC 6238 test vectors)', () => {
  const secret = base32Encode(new TextEncoder().encode('12345678901234567890'))
  it('matches the published examples, so real authenticator apps agree', async () => {
    expect(secret).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
    // The standard's 8-digit examples end in these six digits.
    expect(await totpAt(secret, Math.floor(59 / 30))).toBe('287082')
    expect(await totpAt(secret, Math.floor(1111111109 / 30))).toBe('081804')
    expect(await totpAt(secret, Math.floor(2000000000 / 30))).toBe('279037')
  })
  it('accepts the last, current and next 30 seconds, but not older or newer', async () => {
    const t = 1111111109_000
    const step = Math.floor(t / 30_000)
    expect(await matchTotp(secret, '081804', t)).toBe(step)
    expect(await matchTotp(secret, await totpAt(secret, step - 1), t)).toBe(step - 1)
    expect(await matchTotp(secret, await totpAt(secret, step + 1), t)).toBe(step + 1)
    expect(await matchTotp(secret, await totpAt(secret, step - 2), t)).toBeNull()
    expect(await matchTotp(secret, await totpAt(secret, step + 2), t)).toBeNull()
    expect(await matchTotp(secret, '12345', t)).toBeNull()
    expect(await matchTotp(secret, 'abcdef', t)).toBeNull()
  })
  it('round-trips base32 and tidies recovery codes', () => {
    const bytes = crypto.getRandomValues(new Uint8Array(20))
    expect(base32Decode(base32Encode(bytes))).toEqual(bytes)
    expect(normaliseCode('abcde-fghjk ')).toBe('ABCDEFGHJK')
  })
})

describe('turning sign-in codes on', () => {
  it('needs a signed-in person, shows a secret and QR link, and does nothing until a code is proven', async () => {
    expect((await w.client().post('/api/auth/2fa/setup')).status).toBe(401)
    const c = await w.farmerA()
    const { data } = await c.post('/api/auth/2fa/setup')
    expect(data!.secret).toMatch(/^[A-Z2-7]{32}$/)
    expect(data!.uri).toContain('otpauth://totp/Auxesis%3Afarmer.a%40auxesis.test?secret=' + data!.secret)
    expect((await c.get('/api/auth/me')).data).toMatchObject({ twoFactor: false })
    expect((await w.client().post('/api/auth/login', { email: 'farmer.a@auxesis.test', password: PASSWORD })).data).toHaveProperty('user')
  })

  it('refuses a wrong code, then accepts the right one and gives ten recovery codes once', async () => {
    const c = await w.farmerA()
    const { data } = await c.post('/api/auth/2fa/setup')
    expect((await c.post('/api/auth/2fa/enable', { code: '000000' })).status).toBe(400)
    const ok = await c.post('/api/auth/2fa/enable', { code: await code(data!.secret) })
    expect(ok.status).toBe(200)
    expect(ok.data!.recoveryCodes).toHaveLength(10)
    expect(ok.data!.recoveryCodes[0]).toMatch(/^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/)
    expect(new Set(ok.data!.recoveryCodes).size).toBe(10)
    expect((await c.get('/api/auth/me')).data).toMatchObject({ twoFactor: true })
    expect((await c.get('/api/auth/2fa/recovery-codes')).data).toEqual({ remaining: 10 })
    expect((await c.post('/api/auth/2fa/setup')).status).toBe(409)
  })

  it('stores only hashes of recovery codes, and slows down guessing', async () => {
    const c = await w.farmerA()
    const { recoveryCodes } = await turnOn(c)
    const stored = JSON.stringify((await w.db.prepare('select code_hash from recovery_codes').all()).results)
    for (const r of recoveryCodes) expect(stored).not.toContain(r.replace('-', ''))

    const d = await w.farmerB()
    await d.post('/api/auth/2fa/setup')
    for (let i = 0; i < 8; i++) await d.post('/api/auth/2fa/enable', { code: '000000' })
    expect((await d.post('/api/auth/2fa/enable', { code: '000000' })).status).toBe(429)
  })
})

describe('signing in with sign-in codes on', () => {
  let secret: string
  let recoveryCodes: string[]
  beforeEach(async () => {
    ;({ secret, recoveryCodes } = await turnOn(await w.farmerA()))
  })
  const email = 'farmer.a@auxesis.test'

  it('does not sign in on the password alone', async () => {
    const r = await password(email)
    expect(r.status).toBe(200)
    expect(r.data).toMatchObject({ needsCode: true })
    expect(r.data).not.toHaveProperty('user')
    const c = w.client()
    await c.post('/api/auth/login', { email, password: PASSWORD })
    expect((await c.get('/api/batches')).status).toBe(200) // public data only
    expect((await c.get('/api/farm-members')).status).toBe(401)
    expect((await c.get('/api/auth/me')).data).toMatchObject({ user: null })
  })

  it('signs in with the password then a good code', async () => {
    const c = w.client()
    const { challenge } = (await c.post('/api/auth/login', { email, password: PASSWORD })).data!
    const r = await c.post('/api/auth/login/code', { challenge, code: await code(secret) })
    expect(r.status).toBe(200)
    expect(r.data).toMatchObject({ user: { email }, isStaff: false, twoFactor: true, farmIds: ['farm-a'] })
    expect((await c.get('/api/auth/me')).data).toMatchObject({ user: { email } })
  })

  it('refuses a wrong code and a code from another account, and ends the attempt after five tries', async () => {
    const c = w.client()
    const { challenge } = (await c.post('/api/auth/login', { email, password: PASSWORD })).data!
    for (let i = 0; i < 4; i++) expect((await c.post('/api/auth/login/code', { challenge, code: '000000' })).status).toBe(401)
    expect((await c.post('/api/auth/login/code', { challenge, code: '000000' })).data!.error).toMatch(/Too many wrong codes/)
    expect((await c.post('/api/auth/login/code', { challenge, code: await code(secret) })).data!.error).toMatch(/took too long/)
  })

  it('refuses a made-up or expired pass', async () => {
    expect((await w.client().post('/api/auth/login/code', { challenge: 'x'.repeat(40), code: await code(secret) })).status).toBe(401)
    const { challenge } = (await password(email)).data!
    await w.db.prepare("update login_challenges set expires_at = '2020-01-01T00:00:00Z'").run()
    expect((await w.client().post('/api/auth/login/code', { challenge, code: await code(secret) })).status).toBe(401)
  })

  it('lets a code be used only once', async () => {
    const first = (await password(email)).data!.challenge
    expect((await w.client().post('/api/auth/login/code', { challenge: first, code: await code(secret) })).status).toBe(200)
    const second = (await password(email)).data!.challenge
    expect((await w.client().post('/api/auth/login/code', { challenge: second, code: await code(secret) })).status).toBe(401)
    expect((await w.client().post('/api/auth/login/code', { challenge: second, code: await code(secret, 1) })).status).toBe(200)
  })

  it('accepts each recovery code once, in either spelling', async () => {
    const [one] = recoveryCodes
    const a = (await password(email)).data!.challenge
    expect((await w.client().post('/api/auth/login/code', { challenge: a, code: one.toLowerCase().replace('-', ' ') })).status).toBe(200)
    const b = (await password(email)).data!.challenge
    expect((await w.client().post('/api/auth/login/code', { challenge: b, code: one })).status).toBe(401)
  })

  it('does not let the pass of one account sign in another', async () => {
    const { challenge } = (await password(email)).data!
    const other = await turnOn(await w.farmerB())
    expect((await w.client().post('/api/auth/login/code', { challenge, code: await code(other.secret) })).status).toBe(401)
  })

  it('also counts wrong codes against the email, so guessing across many passes stops', async () => {
    for (let i = 0; i < 8; i++) {
      const { challenge } = (await password(email)).data!
      await w.client().post('/api/auth/login/code', { challenge, code: '000000' })
    }
    expect((await password(email)).status).toBe(429)
  })
})

describe('turning sign-in codes off or resetting them', () => {
  it('needs the password and a code to turn off yourself', async () => {
    const c = await w.farmerA()
    const { secret } = await turnOn(c)
    expect((await c.post('/api/auth/2fa/disable', { password: 'wrong-password-1', code: await code(secret) })).status).toBe(400)
    expect((await c.post('/api/auth/2fa/disable', { password: PASSWORD, code: '000000' })).status).toBe(400)
    expect((await c.post('/api/auth/2fa/disable', { password: PASSWORD, code: await code(secret) })).status).toBe(200)
    expect((await c.get('/api/auth/me')).data).toMatchObject({ twoFactor: false })
    expect(await w.db.prepare('select * from recovery_codes').all()).toMatchObject({ results: [] })
    expect((await password('farmer.a@auxesis.test')).data).toHaveProperty('user')
  })

  it('lets staff reset someone else, who is then signed out everywhere; farmers cannot', async () => {
    const farmer = await w.farmerA()
    await turnOn(farmer)
    const other = await w.farmerB()
    expect((await other.post('/api/users/u-a/2fa/reset')).status).toBe(403)
    const staff = await w.staff()
    const list = (await staff.get('/api/users')).data as { id: string; twoFactor: boolean }[]
    expect(list.find((u) => u.id === 'u-a')!.twoFactor).toBe(true)
    expect((await staff.post('/api/users/u-a/2fa/reset')).status).toBe(200)
    expect((await staff.post('/api/users/nobody/2fa/reset')).status).toBe(404)
    expect((await staff.post('/api/users/u-staff/2fa/reset')).status).toBe(400)
    expect((await farmer.get('/api/auth/me')).data).toMatchObject({ user: null })
    expect(((await staff.get('/api/users')).data as { id: string; twoFactor: boolean }[]).find((u) => u.id === 'u-a')!.twoFactor).toBe(false)
    expect((await password('farmer.a@auxesis.test')).data).toHaveProperty('user')
  })
})
