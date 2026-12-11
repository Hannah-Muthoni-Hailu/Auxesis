import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { renderWithProviders } from '@/test/render'
import Prices from './Prices'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))

const alert = (over: Record<string, unknown>) => ({
  id: 'a1', crop: 'Red Capsicum', direction: 'above', target_kes: 150, phone: '254712345678', status: 'active',
  price_at_trigger: null, triggered_at: null, notified_at: null, notified_via: null, created_at: '2026-12-09T08:00:00Z', ...over,
})

describe('Prices (staff)', () => {
  beforeEach(() => {
    holder.api = createFakeApi({
      marketPrices: [{ crop: 'Red Capsicum', price_kes: 120, previous_price: null, unit: 'kg', updated_at: '2026-12-10T08:00:00Z' }],
      priceAlerts: [
        alert({ id: 'w1', status: 'triggered', price_at_trigger: 160, triggered_at: '2026-12-10T09:00:00Z' }),
        alert({ id: 'x1', crop: 'Chillies', direction: 'below', target_kes: 90, phone: '254700000009' }),
      ],
    })
  })

  it('sets a price', async () => {
    renderWithProviders(<Prices />)
    expect(await screen.findByText('KSh 120 per kg')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('New price for Red Capsicum'), '135')
    await userEvent.click(within(screen.getByLabelText('New price for Red Capsicum').closest('li')!).getByRole('button', { name: 'Update' }))
    await screen.findByText('KSh 120 per kg')
    expect(holder.api.writes()).toContainEqual({ method: 'PUT', path: '/api/market-prices/Red%20Capsicum', body: { price_kes: 135 } })
  })

  it('keeps Update disabled for a price that is not a whole number', async () => {
    renderWithProviders(<Prices />)
    await userEvent.type(await screen.findByLabelText('New price for Chillies'), '12.5')
    expect(within(screen.getByLabelText('New price for Chillies').closest('li')!).getByRole('button', { name: 'Update' })).toBeDisabled()
  })

  it('lists reached alerts with a WhatsApp link, and the ones still being watched', async () => {
    renderWithProviders(<Prices />)
    expect(await screen.findByText('Reached, waiting to be sent (1)')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: /WhatsApp/ })
    expect(link.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/254712345678\?text=/)
    expect(decodeURIComponent(link.getAttribute('href')!)).toContain('Red Capsicum is now KSh 160 per kg')
    expect(screen.getByText('Watching (1)')).toBeInTheDocument()
    expect(screen.getByText(/Chillies below KSh 90/)).toBeInTheDocument()
  })

  it('marks an alert sent and can delete one', async () => {
    renderWithProviders(<Prices />)
    await userEvent.click(await screen.findByRole('button', { name: 'Mark sent' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete alert for Red Capsicum' }))
    expect(holder.api.writes()).toEqual([
      { method: 'POST', path: '/api/price-alerts/w1/sent', body: undefined },
      { method: 'DELETE', path: '/api/price-alerts/w1', body: undefined },
    ])
  })
})
