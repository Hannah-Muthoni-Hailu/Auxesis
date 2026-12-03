import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { batchRow, farmA, renderWithProviders } from '@/test/render'
import FeaturedNotice from './FeaturedNotice'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))

// The notice waits two seconds before appearing, so allow a little longer than that.
const APPEARS = { timeout: 4000 }

const featured = batchRow({
  id: 'f1',
  batch_code: 'AUX-KAR-010',
  crop: 'Yellow Capsicum',
  stage: 'ready_for_market',
  quantity_kg: 750,
  grade: 'A',
  market_ready_on: '2026-11-20',
  featured: true,
  sold_out: false,
  farms: { ...farmA, county: 'Kirinyaga' },
})

describe('FeaturedNotice', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('shows a featured batch that is ready for market, with a quote link for its crop', async () => {
    holder.api = createFakeApi({ batches: [featured] })
    renderWithProviders(<FeaturedNotice />)
    expect(await screen.findByText('Yellow Capsicum · 750 kg', {}, APPEARS)).toBeInTheDocument()
    expect(screen.getByText(/Grade A · Kirinyaga/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Request a quote/ })).toHaveAttribute(
      'href',
      '/quote?crop=Yellow%20Capsicum',
    )
  })

  it('stays hidden when no batch is featured', async () => {
    holder.api = createFakeApi({ batches: [{ ...featured, featured: false }] })
    renderWithProviders(<FeaturedNotice />)
    await new Promise((resolve) => setTimeout(resolve, 2500))
    expect(screen.queryByRole('region', { name: 'Now available' })).not.toBeInTheDocument()
  })

  it('leaves out batches that have been marked sold out', async () => {
    holder.api = createFakeApi({ batches: [{ ...featured, sold_out: true }] })
    renderWithProviders(<FeaturedNotice />)
    await new Promise((resolve) => setTimeout(resolve, 2500))
    expect(screen.queryByRole('region', { name: 'Now available' })).not.toBeInTheDocument()
  })

  it('closes when the visitor presses Close, and stays closed for this visit', async () => {
    const user = userEvent.setup()
    holder.api = createFakeApi({ batches: [featured] })
    const { unmount } = renderWithProviders(<FeaturedNotice />)
    await screen.findByText('Yellow Capsicum · 750 kg', {}, APPEARS)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('region', { name: 'Now available' })).not.toBeInTheDocument()
    unmount()

    renderWithProviders(<FeaturedNotice />)
    await new Promise((resolve) => setTimeout(resolve, 2500))
    expect(screen.queryByRole('region', { name: 'Now available' })).not.toBeInTheDocument()
  })
})
