import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { renderWithProviders } from '@/test/render'
import PriceAlertForm from './PriceAlertForm'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))

const prices = [{ crop: 'Red Capsicum', price_kes: 120, previous_price: null, unit: 'kg', updated_at: '2026-12-10T08:00:00Z' }]

async function fill(user: ReturnType<typeof userEvent.setup>, over: { target?: string; phone?: string } = {}) {
  await screen.findByRole('option', { name: 'Red Capsicum' })
  await user.selectOptions(screen.getByLabelText('Produce'), 'Red Capsicum')
  await user.type(screen.getByLabelText('Target price (KSh)'), over.target ?? '150')
  await user.type(screen.getByLabelText('Your mobile number'), over.phone ?? '0712 345 678')
}

describe('PriceAlertForm', () => {
  beforeEach(() => {
    holder.api = createFakeApi({ marketPrices: prices })
  })

  it('only offers crops that have a published price', async () => {
    renderWithProviders(<PriceAlertForm />)
    const select = await screen.findByLabelText('Produce')
    await waitFor(() => expect(select.querySelectorAll('option')).toHaveLength(2))
    expect(screen.getByRole('option', { name: 'Red Capsicum' })).toBeInTheDocument()
  })

  it('says alerts are not open when no prices are published', async () => {
    holder.api = createFakeApi({ marketPrices: [] })
    renderWithProviders(<PriceAlertForm />)
    expect(await screen.findByText('Price alerts open once prices are published.')).toBeInTheDocument()
  })

  it('sends the alert and shows the one-time cancel link', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PriceAlertForm />)
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Set alert' }))

    expect(await screen.findByText('Alert set')).toBeInTheDocument()
    expect(holder.api.writes()).toEqual([
      { method: 'POST', path: '/api/price-alerts', body: { crop: 'Red Capsicum', direction: 'above', target_kes: 150, phone: '0712 345 678' } },
    ])
    expect(screen.getByText(/\/alerts\/cancel\?token=secret-cancel-token-123/)).toBeInTheDocument()
  })

  it('checks the details before sending anything', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PriceAlertForm />)
    await fill(user, { target: '12.5', phone: '12345' })
    await user.click(screen.getByRole('button', { name: 'Set alert' }))
    expect(await screen.findByText('Enter a whole number of shillings')).toBeInTheDocument()
    expect(screen.getByText(/Enter a Kenyan mobile number/)).toBeInTheDocument()
    expect(holder.api.writes()).toEqual([])
  })

  it('shows the server’s reason when the alert is refused', async () => {
    holder.api = createFakeApi({ marketPrices: prices }, { writeError: 'Red Capsicum is already KSh 120 per kg.', status: 400 })
    const user = userEvent.setup()
    renderWithProviders(<PriceAlertForm />)
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Set alert' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('already KSh 120')
  })

  it('saves nothing when the hidden bot-trap field is filled', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PriceAlertForm />)
    await fill(user)
    await user.type(document.getElementById('alert-website')!, 'http://spam.test')
    await user.click(screen.getByRole('button', { name: 'Set alert' }))
    expect(await screen.findByText('Alert set')).toBeInTheDocument()
    expect(holder.api.writes()).toEqual([])
  })
})
