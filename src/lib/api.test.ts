import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from './api'
import { onHumanCheckReset, setHumanToken } from './humanCheck'

const reply = (status: number, body: unknown) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }))

afterEach(() => vi.restoreAllMocks())

describe('api()', () => {
  it('sends JSON with the sign-in cookie and returns the answer', async () => {
    const spy = reply(200, { ok: true })
    expect(await api('POST', '/api/enquiries', { name: 'Jane' })).toEqual({ ok: true })
    expect(spy).toHaveBeenCalledWith('/api/enquiries', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"name":"Jane"}',
      credentials: 'same-origin',
    })
  })

  it('sends no body or content type on a read', async () => {
    const spy = reply(200, [])
    await api('GET', '/api/batches')
    expect(spy.mock.calls[0][1]).toMatchObject({ method: 'GET', headers: {}, body: undefined })
  })

  it('turns an error answer into an ApiError carrying the API’s message', async () => {
    reply(403, { error: 'Only Auxesis staff can do this' })
    await expect(api('GET', '/api/users')).rejects.toMatchObject({ status: 403, message: 'Only Auxesis staff can do this' })
  })

  it('has a safe message when the answer is not JSON, and when the network is down', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('<html>oops</html>', { status: 502 }))
    await expect(api('GET', '/api/batches')).rejects.toMatchObject({ status: 502, message: expect.stringMatching(/went wrong/) })
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('network down'))
    const error = (await api('GET', '/api/batches').catch((e: unknown) => e)) as ApiError
    expect(error).toBeInstanceOf(ApiError)
    expect(error.message).toBe('Failed to fetch')
  })
})

describe('api() security-check token', () => {
  it('sends the token once on a POST, then asks the widget for a fresh one', async () => {
    const spy = reply(201, { ok: true })
    const reset = vi.fn()
    const stop = onHumanCheckReset(reset)
    setHumanToken('tok-1')
    await api('POST', '/api/enquiries', { name: 'Jane' })
    expect(spy.mock.calls[0][1]).toMatchObject({ headers: { 'content-type': 'application/json', 'x-turnstile-token': 'tok-1' } })
    expect(reset).toHaveBeenCalledTimes(1)

    await api('POST', '/api/enquiries', { name: 'Jane' })
    expect((spy.mock.calls[1][1] as RequestInit).headers).not.toHaveProperty('x-turnstile-token')
    expect(reset).toHaveBeenCalledTimes(1)
    stop()
  })

  it('does not spend the token on a read', async () => {
    const spy = reply(200, [])
    setHumanToken('tok-2')
    await api('GET', '/api/batches')
    expect((spy.mock.calls[0][1] as RequestInit).headers).not.toHaveProperty('x-turnstile-token')
    setHumanToken('')
  })
})
