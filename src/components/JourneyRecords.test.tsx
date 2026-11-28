import { screen } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { createFakeDb, type FakeDb } from '@/test/fakeDb'
import { renderWithProviders } from '@/test/render'
import JourneyRecords from './JourneyRecords'

const holder = vi.hoisted(() => ({ db: null as unknown as FakeDb }))
vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: { from: (table: string) => holder.db.from(table) },
}))

describe('JourneyRecords (public)', () => {
  beforeEach(() => {
    holder.db = createFakeDb({
      public_journey_events: [
        { batch_code: 'AUX-KAR-001', event_type: 'delivered', occurred_on: '2026-11-10', location: 'Marikiti', note: null },
        { batch_code: 'AUX-KAR-001', event_type: 'collected', occurred_on: '2026-11-08', location: 'Karatina', note: null },
        { batch_code: 'AUX-KAR-002', event_type: 'packed', occurred_on: '2026-11-09', location: null, note: null },
      ],
      public_farm_inputs: [{ batch_code: 'AUX-KAR-001', input_type: 'spray', applied_on: '2026-11-02' }],
    })
  })

  it('lists this batch\'s journey steps in date order, with place', async () => {
    renderWithProviders(<JourneyRecords batchCode="AUX-KAR-001" />)
    const items = await screen.findAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Collected from the farm')
    expect(items[0]).toHaveTextContent('Karatina')
    expect(items[1]).toHaveTextContent('Delivered')
    expect(screen.queryByText(/Packed/)).not.toBeInTheDocument()
  })

  it('shows the farm input type and date, and nothing private', async () => {
    renderWithProviders(<JourneyRecords batchCode="AUX-KAR-001" />)
    expect(await screen.findByText('Spraying')).toBeInTheDocument()
    expect(screen.queryByText(/safe/i)).not.toBeInTheDocument()
  })

  it('says so when a batch has no records yet', async () => {
    renderWithProviders(<JourneyRecords batchCode="AUX-NONE-999" />)
    expect(await screen.findByText('No journey records yet.')).toBeInTheDocument()
    expect(screen.getByText('No farm records yet.')).toBeInTheDocument()
  })
})
