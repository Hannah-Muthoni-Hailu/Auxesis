import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Batch } from '@/lib/batches'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { batchRow, farmA, farmB, renderWithProviders } from '@/test/render'
import BatchForm from './BatchForm'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))

const writes = () => holder.api.writes()

describe('BatchForm', () => {
  beforeEach(() => {
    holder.api = createFakeApi({})
  })

  it('shows what is missing and saves nothing when submitted empty', async () => {
    const user = userEvent.setup()
    renderWithProviders(<BatchForm farms={[farmA, farmB]} onDone={() => {}} />)

    await user.click(screen.getByRole('button', { name: 'Add batch' }))

    expect(await screen.findByText('Choose a farm')).toBeInTheDocument()
    expect(screen.getByText('Choose a crop')).toBeInTheDocument()
    expect(screen.getByText('Enter the quantity in whole kilograms')).toBeInTheDocument()
    expect(writes()).toHaveLength(0)
  })

  it('adds a batch to the farmer’s only farm, without sending a batch code', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    renderWithProviders(<BatchForm farms={[farmA]} onDone={onDone} />)

    await user.selectOptions(screen.getByLabelText('Crop'), 'Zucchini')
    await user.type(screen.getByLabelText('Expected quantity (kg)'), '500')
    await user.click(screen.getByRole('button', { name: 'Add batch' }))

    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const [insert] = writes()
    expect(insert.method).toBe('POST')
    expect(insert.path).toBe('/api/batches')
    expect(insert.body).toMatchObject({
      farm_id: 'fa',
      crop: 'Zucchini',
      stage: 'planted',
      quantity_kg: 500,
    })
    expect(insert.body).not.toHaveProperty('batch_code')
  })

  it('shows a friendly message when the database refuses', async () => {
    holder.api = createFakeApi({}, { writeError: 'You are not allowed to change this batch.' })
    const user = userEvent.setup()
    renderWithProviders(<BatchForm farms={[farmA]} onDone={() => {}} />)

    await user.selectOptions(screen.getByLabelText('Crop'), 'Chillies')
    await user.type(screen.getByLabelText('Expected quantity (kg)'), '50')
    await user.click(screen.getByRole('button', { name: 'Add batch' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/not allowed/i)
  })

  it('edits an existing batch', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    const batch = batchRow({ id: 'b9', quantity_kg: 500 }) as unknown as Batch
    renderWithProviders(<BatchForm farms={[farmA]} batch={batch} onDone={onDone} />)

    const quantity = screen.getByLabelText('Expected quantity (kg)')
    await user.clear(quantity)
    await user.type(quantity, '750')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const [update] = writes()
    expect(update.method).toBe('PATCH')
    expect(update.path).toBe('/api/batches/b9')
    expect(update.body).toMatchObject({ quantity_kg: 750, crop: 'Zucchini' })
  })
})
