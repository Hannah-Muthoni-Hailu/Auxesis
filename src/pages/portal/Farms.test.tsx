import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { farmA, farmB, renderWithProviders } from '@/test/render'
import Farms from './Farms'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))

describe('Farms & farmers (staff)', () => {
  beforeEach(() => {
    holder.api = createFakeApi({
      farms: [farmA, farmB],
      farmMembers: [{ farm_id: 'fa', user_id: 'u-a', email: 'farmer.a@example.com' }],
    })
  })

  it('lists farms with their linked farmer accounts, and points to Accounts for new ones', async () => {
    renderWithProviders(<Farms />)
    const card = (await screen.findByText('Sample Grower A')).closest('li')!
    expect(within(card).getByText('farmer.a@example.com')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Accounts' })).toHaveAttribute('href', '/portal/accounts')
    expect(screen.queryByText(/supabase/i)).not.toBeInTheDocument()
  })

  it('adds a farm', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Farms />)
    await screen.findByText('Sample Grower A')
    await user.type(screen.getByLabelText('Farm name'), 'Meru Greens')
    await user.type(screen.getByLabelText('County'), 'Meru')
    await user.click(screen.getByRole('button', { name: 'Add farm' }))
    await waitFor(() =>
      expect(holder.api.writes()).toEqual([
        { method: 'POST', path: '/api/farms', body: { name: 'Meru Greens', county: 'Meru', farmer: null, is_own_farm: false } },
      ]),
    )
  })

  it('links a farmer to a farm by email, and unlinks after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderWithProviders(<Farms />)
    await screen.findByText('Sample Grower B')
    await user.type(screen.getByLabelText('Farmer email to link to Sample Grower B'), 'x@example.com')
    await user.click(within(screen.getByText('Sample Grower B').closest('li')!).getByRole('button', { name: 'Link farmer' }))
    await waitFor(() => expect(holder.api.writes()).toEqual([{ method: 'POST', path: '/api/farms/fb/members', body: { email: 'x@example.com' } }]))

    holder.api.calls.length = 0
    await user.click(screen.getByRole('button', { name: /Remove/ }))
    await waitFor(() => expect(holder.api.writes()).toEqual([{ method: 'DELETE', path: '/api/farms/fa/members/u-a', body: undefined }]))
  })

  it('tells staff when there is no account for that email', async () => {
    holder.api = createFakeApi({ farms: [farmA] }, { writeError: 'No account found for that email. Create the account first.', status: 404 })
    const user = userEvent.setup()
    renderWithProviders(<Farms />)
    await screen.findByText('Sample Grower A')
    await user.type(screen.getByLabelText('Farmer email to link to Sample Grower A'), 'nobody@example.com')
    await user.click(screen.getByRole('button', { name: 'Link farmer' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Create it under Accounts first/)
  })
})
