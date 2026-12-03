import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { renderWithProviders } from '@/test/render'
import Enquiries from './Enquiries'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))

const row = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  name: 'Jane Wanjiru',
  phone: '0712 345 678',
  email: null,
  crop: 'Broccoli',
  quantity: '500kg a week',
  delivery_point: 'Gikomba',
  message: 'Need weekly supply',
  created_at: '2026-10-29T08:00:00Z',
  ...over,
})

describe('Enquiries (staff)', () => {
  beforeEach(() => {
    holder.api = createFakeApi({ enquiries: [row()] })
  })

  it('lists enquiries with call and WhatsApp links', async () => {
    renderWithProviders(<Enquiries />)

    expect(await screen.findByText('Jane Wanjiru')).toBeInTheDocument()
    expect(screen.getByText('500kg a week')).toBeInTheDocument()
    expect(screen.getByText('Need weekly supply')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Call/ })).toHaveAttribute('href', 'tel:+254712345678')
    expect(screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')).toContain(
      'wa.me/254712345678',
    )
  })

  it('shows a friendly message when there are none', async () => {
    holder.api = createFakeApi({ enquiries: [] })
    renderWithProviders(<Enquiries />)
    expect(await screen.findByText('No enquiries yet.')).toBeInTheDocument()
  })

  it('deletes an enquiry after confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderWithProviders(<Enquiries />)

    await user.click(await screen.findByRole('button', { name: /Delete/ }))

    await waitFor(() => {
      expect(holder.api.writes()).toEqual([{ method: 'DELETE', path: '/api/enquiries/e1', body: undefined }])
    })
    confirm.mockRestore()
  })

  it('does not delete when staff cancel', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const user = userEvent.setup()
    renderWithProviders(<Enquiries />)

    await user.click(await screen.findByRole('button', { name: /Delete/ }))
    expect(holder.api.writes()).toHaveLength(0)
    confirm.mockRestore()
  })
})
