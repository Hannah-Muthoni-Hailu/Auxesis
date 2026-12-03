import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { renderWithProviders } from '@/test/render'
import Registrations from './Registrations'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))

const row = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  name: 'Wanjiku Kamau',
  phone: '0712 345 678',
  county: 'Kirinyaga',
  crops: 'Cucumbers, chillies',
  volume: '500kg a week',
  message: 'Greenhouse ready in March',
  created_at: '2026-10-29T08:00:00Z',
  ...over,
})

describe('Farmer registrations (staff)', () => {
  beforeEach(() => {
    holder.api = createFakeApi({ registrations: [row()] })
  })

  it('lists registrations with call and WhatsApp links', async () => {
    renderWithProviders(<Registrations />)
    expect(await screen.findByText('Wanjiku Kamau')).toBeInTheDocument()
    expect(screen.getByText('Cucumbers, chillies')).toBeInTheDocument()
    expect(screen.getByText('Kirinyaga')).toBeInTheDocument()
    expect(screen.getByText('Greenhouse ready in March')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Call/ })).toHaveAttribute('href', 'tel:+254712345678')
    expect(screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')).toContain('wa.me/254712345678')
  })

  it('shows a friendly message when there are none', async () => {
    holder.api = createFakeApi({ registrations: [] })
    renderWithProviders(<Registrations />)
    expect(await screen.findByText('No registrations yet.')).toBeInTheDocument()
  })

  it('deletes after confirmation only', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderWithProviders(<Registrations />)
    await user.click(await screen.findByRole('button', { name: /Delete/ }))
    await waitFor(() => {
      expect(holder.api.writes()).toEqual([{ method: 'DELETE', path: '/api/registrations/r1', body: undefined }])
    })
    confirm.mockReturnValue(false)
    holder.api.calls.length = 0
    await user.click(await screen.findByRole('button', { name: /Delete/ }))
    expect(holder.api.writes()).toHaveLength(0)
    confirm.mockRestore()
  })

  it('tells staff when the database refuses the delete', async () => {
    holder.api = createFakeApi({ registrations: [row()] }, { writeError: 'Only Auxesis staff can do this' })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderWithProviders(<Registrations />)
    await user.click(await screen.findByRole('button', { name: /Delete/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Only Auxesis staff/)
  })
})
