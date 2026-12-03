import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { batchRow, farmA, farmB, renderWithProviders } from '@/test/render'
import Traceability from './Traceability'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))

describe('Trace a batch', () => {
  beforeEach(() => {
    holder.api = createFakeApi({
      batches: [
        batchRow({
          id: '1', batch_code: 'AUX-KAR-001', crop: 'English Cucumber', stage: 'harvesting',
          block: 'Greenhouse 2', farm_id: 'fa', farms: farmA,
          batch_events: [
            { id: 'e1', batch_id: '1', stage: 'planted', occurred_on: '2026-08-01' },
            { id: 'e2', batch_id: '1', stage: 'harvesting', occurred_on: '2026-10-20' },
          ],
        }),
        batchRow({ id: '2', batch_code: 'AUX-SAM-102', crop: 'Chillies', stage: 'planted', farm_id: 'fb', farms: farmB }),
      ],
    })
  })

  it('traces a batch from a typed code, ignoring case, and shows its dated journey', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Traceability />)
    await screen.findByRole('button', { name: 'AUX-KAR-001' })

    await user.type(screen.getByLabelText('Batch code'), 'aux-kar-001')
    await user.click(screen.getByRole('button', { name: /Trace batch/ }))

    expect(await screen.findByText(/Journey of English Cucumber · Greenhouse 2/)).toBeInTheDocument()
    expect(screen.getByText('1 Aug 2026')).toBeInTheDocument()
    expect(screen.getByText('20 Oct 2026')).toBeInTheDocument()
    expect(screen.getByText('Now')).toBeInTheDocument()
    expect(holder.api.calls.some((c) => c.path === '/api/batches/by-code/AUX-KAR-001')).toBe(true)
  })

  it('opens straight to a batch from a ?code= link', async () => {
    renderWithProviders(<Traceability />, '/traceability?code=AUX-KAR-001')
    expect(await screen.findByText(/Journey of English Cucumber/)).toBeInTheDocument()
  })

  it('offers sample codes that run the lookup', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Traceability />)
    await screen.findByRole('button', { name: 'AUX-KAR-001' })
    await user.click(screen.getByRole('button', { name: 'AUX-SAM-102' }))
    expect(await screen.findByText(/Journey of Chillies/)).toBeInTheDocument()
  })

  it('says so, with a contact link, when the code is not found', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Traceability />)
    await screen.findByRole('button', { name: 'AUX-KAR-001' })
    await user.type(screen.getByLabelText('Batch code'), 'NOPE-1')
    await user.click(screen.getByRole('button', { name: /Trace batch/ }))
    expect(await screen.findByText(/no batch with the code/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'contact us' })).toHaveAttribute('href', '/contact')
  })
})
