import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { farmA, farmB, renderWithProviders } from '@/test/render'
import Accounts from './Accounts'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))
vi.mock('@/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'u-staff', email: 'staff@example.com' } }) }))

const users = [
  { id: 'u-staff', email: 'staff@example.com', isStaff: true, createdAt: '2026-10-01T00:00:00Z', farmIds: [] },
  { id: 'u-a', email: 'farmer.a@example.com', isStaff: false, twoFactor: true, createdAt: '2026-10-02T00:00:00Z', farmIds: ['fa'] },
  { id: 'u-new', email: 'new@example.com', isStaff: false, createdAt: '2026-10-03T00:00:00Z', farmIds: [] },
]

describe('Accounts (staff)', () => {
  beforeEach(() => {
    holder.api = createFakeApi({ users, farms: [farmA, farmB] })
  })

  it('lists staff and farmers with their farm, and cannot delete yourself', async () => {
    renderWithProviders(<Accounts />)
    const farmer = (await screen.findByText('farmer.a@example.com')).closest('li')!
    expect(farmer).toHaveTextContent('Farmer · Sample Grower A')
    expect(screen.getByText('new@example.com').closest('li')).toHaveTextContent('not linked to a farm yet')
    const me = screen.getByText('staff@example.com').closest('li')!
    expect(me).toHaveTextContent('Auxesis staff')
    expect(within(me).queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument()
  })

  it('creates a farmer account for a farm and shows the temporary password once', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Accounts />)
    await screen.findByText('farmer.a@example.com')

    const suggested = (screen.getByLabelText('Temporary password') as HTMLInputElement).value
    expect(suggested.length).toBeGreaterThanOrEqual(10)
    await user.type(screen.getByLabelText('Sign-in email'), 'wanjiku@example.com')
    await user.selectOptions(screen.getByLabelText('Farm (for farmers)'), 'fb')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    await waitFor(() =>
      expect(holder.api.writes()).toEqual([
        { method: 'POST', path: '/api/users', body: { email: 'wanjiku@example.com', password: suggested, isStaff: false, farmId: 'fb' } },
      ]),
    )
    const handover = await screen.findByRole('status')
    expect(handover).toHaveTextContent('wanjiku@example.com')
    expect(handover).toHaveTextContent(suggested)
    await user.click(within(handover).getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('creates a staff account without a farm', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Accounts />)
    await screen.findByText('farmer.a@example.com')
    await user.type(screen.getByLabelText('Sign-in email'), 'boss@example.com')
    await user.click(screen.getByLabelText(/Auxesis staff \(full access/))
    expect(screen.queryByLabelText('Farm (for farmers)')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(holder.api.writes()[0].body).toMatchObject({ email: 'boss@example.com', isStaff: true }))
    expect(holder.api.writes()[0].body).not.toHaveProperty('farmId')
  })

  it('sets a new temporary password after confirmation and shows it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderWithProviders(<Accounts />)
    const row = (await screen.findByText('farmer.a@example.com')).closest('li')!
    await user.click(within(row).getByRole('button', { name: /New password/ }))
    await waitFor(() => expect(holder.api.writes()[0]).toMatchObject({ method: 'POST', path: '/api/users/u-a/password' }))
    const { password } = holder.api.writes()[0].body as { password: string }
    expect(await screen.findByRole('status')).toHaveTextContent(password)
  })

  it('does nothing when staff cancel, and deletes only after confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const user = userEvent.setup()
    renderWithProviders(<Accounts />)
    const row = (await screen.findByText('farmer.a@example.com')).closest('li')!
    await user.click(within(row).getByRole('button', { name: /Delete/ }))
    await user.click(within(row).getByRole('button', { name: /New password/ }))
    expect(holder.api.writes()).toHaveLength(0)

    confirm.mockReturnValue(true)
    await user.click(within(row).getByRole('button', { name: /Delete/ }))
    await waitFor(() => expect(holder.api.writes()).toEqual([{ method: 'DELETE', path: '/api/users/u-a', body: undefined }]))
  })

  it('shows the API’s reason when an account cannot be created', async () => {
    holder.api = createFakeApi({ users, farms: [farmA] }, { writeError: 'An account with that email already exists', status: 409 })
    const user = userEvent.setup()
    renderWithProviders(<Accounts />)
    await screen.findByText('farmer.a@example.com')
    await user.type(screen.getByLabelText('Sign-in email'), 'farmer.a@example.com')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('An account with that email already exists')
    expect(screen.queryByText(/Give these sign-in details/)).not.toBeInTheDocument()
  })

  it('shows who has sign-in codes and lets staff reset someone else’s, but not their own', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderWithProviders(<Accounts />)
    const farmer = (await screen.findByText('farmer.a@example.com')).closest('li')!
    expect(farmer).toHaveTextContent('sign-in codes on')
    expect(screen.getByText('new@example.com').closest('li')).toHaveTextContent('no sign-in codes')
    expect(within(screen.getByText('staff@example.com').closest('li')!).queryByRole('button', { name: /Reset codes/ })).not.toBeInTheDocument()
    expect(within(screen.getByText('new@example.com').closest('li')!).queryByRole('button', { name: /Reset codes/ })).not.toBeInTheDocument()

    await user.click(within(farmer).getByRole('button', { name: /Reset codes/ }))
    expect(holder.api.writes()).toContainEqual({ method: 'POST', path: '/api/users/u-a/2fa/reset', body: undefined })
  })
})
