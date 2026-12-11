// A tiny stand-in for the Auxesis API, used only in tests.
// It answers the same calls the app makes and records every call so tests can check what was sent.
import { ApiError } from '@/lib/api'

type Row = Record<string, unknown>

export interface ApiCall {
  method: string
  path: string
  body?: unknown
}

export interface FakeData {
  batches?: Row[]
  farms?: Row[]
  farmMembers?: Row[]
  enquiries?: Row[]
  registrations?: Row[]
  journey?: Row[]
  farmInputs?: Row[]
  users?: Row[]
  marketPrices?: Row[]
  priceAlerts?: Row[]
  smsConfigured?: boolean
}

export interface FakeApiOptions {
  /** Every change (anything but a read) is refused with this message, as for someone without access. */
  writeError?: string
  /** Defaults to 403 (not allowed). Use 0 for "could not reach the server". */
  status?: number
}

export function createFakeApi(data: FakeData = {}, options: FakeApiOptions = {}) {
  const calls: ApiCall[] = []

  async function request(method: string, path: string, body?: unknown): Promise<unknown> {
    calls.push({ method, path, body })
    if (method !== 'GET') {
      if (options.writeError !== undefined) throw new ApiError(options.status ?? 403, options.writeError)
      if (path === '/api/auth/2fa/setup') return { secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', uri: 'otpauth://totp/Auxesis%3Aa%40b.c?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP' }
      if (path === '/api/auth/2fa/enable') return { recoveryCodes: ['AAAAA-BBBBB', 'CCCCC-DDDDD', 'EEEEE-FFFFF', 'GGGGG-HHHHH', 'JJJJJ-KKKKK', 'LLLLL-MMMMM', 'NNNNN-PPPPP', 'QQQQQ-RRRRR', 'SSSSS-TTTTT', 'UUUUU-VVVVV'] }
      if (path === '/api/price-alerts' && method === 'POST') return { id: 'alert-1', cancelToken: 'secret-cancel-token-123' }
      return { ok: true }
    }

    const batches = data.batches ?? []
    const byCode = (rows: Row[], code: string) => rows.filter((r) => r.batch_code === code)
    const code = decodeURIComponent(path.split('/').pop() ?? '')

    if (path === '/api/batches') return batches
    if (path === '/api/batches/featured') return batches.filter((b) => b.featured && !b.sold_out && b.stage === 'ready_for_market')
    if (path.startsWith('/api/batches/by-code/')) return batches.find((b) => b.batch_code === code) ?? null
    if (path.startsWith('/api/journey/')) return byCode(data.journey ?? [], code)
    if (path.startsWith('/api/farm-inputs/')) return byCode(data.farmInputs ?? [], code)
    if (path === '/api/farms') return data.farms ?? []
    if (path === '/api/farm-members') return data.farmMembers ?? []
    if (path === '/api/enquiries') return data.enquiries ?? []
    if (path === '/api/registrations') return data.registrations ?? []
    if (path === '/api/users') return data.users ?? []
    if (path === '/api/auth/2fa/recovery-codes') return { remaining: 10 }
    if (path === '/api/market-prices') return data.marketPrices ?? []
    if (path === '/api/price-alerts') return { smsConfigured: data.smsConfigured ?? false, alerts: data.priceAlerts ?? [] }
    return null
  }

  return {
    calls,
    request,
    /** Everything that changed something. */
    writes: () => calls.filter((c) => c.method !== 'GET'),
  }
}

export type FakeApi = ReturnType<typeof createFakeApi>
