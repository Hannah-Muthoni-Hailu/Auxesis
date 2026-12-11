import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { renderWithProviders } from '@/test/render'
import AlertCancel from './AlertCancel'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))

describe('AlertCancel', () => {
  beforeEach(() => {
    holder.api = createFakeApi()
  })

  it('does nothing until the button is pressed, then cancels with the token from the link', async () => {
    renderWithProviders(<AlertCancel />, '/alerts/cancel?token=abc-def-ghi-123')
    expect(holder.api.calls).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Cancel alert' }))
    expect(await screen.findByText(/Your alert is cancelled/)).toBeInTheDocument()
    expect(holder.api.writes()).toEqual([{ method: 'POST', path: '/api/price-alerts/cancel', body: { token: 'abc-def-ghi-123' } }])
  })

  it('explains a link with no code', () => {
    renderWithProviders(<AlertCancel />, '/alerts/cancel')
    expect(screen.getByText(/missing its code/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel alert' })).not.toBeInTheDocument()
  })
})
