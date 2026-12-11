// The one place the website talks to the Auxesis API (the Worker in worker/).
// The sign-in cookie is sent automatically, so nothing here handles passwords or tokens.



import { resetHumanChecks, takeHumanToken } from './humanCheck'

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  // A form's security-check token is single use: send it once, then ask the widget for a fresh one.
  const humanToken = method === 'POST' ? takeHumanToken() : ''
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (humanToken) headers['x-turnstile-token'] = humanToken

  let res: Response
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    })
  } catch {
    throw new ApiError(0, 'Failed to fetch')
  }
  if (humanToken) resetHumanChecks()
  const data = (await res.json().catch(() => null)) as { error?: string } | null
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Something went wrong. Please try again.')
  return data as T
}
