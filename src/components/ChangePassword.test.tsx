import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { renderWithProviders } from '@/test/render'
import ChangePassword from './ChangePassword'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))

async function fill(user: ReturnType<typeof userEvent.setup>, next = 'a-new-password-1', again = next) {
  await user.click(screen.getByRole('button', { name: 'Change my password' }))
  await user.type(screen.getByLabelText('Current password'), 'old-password-123')
  await user.type(screen.getByLabelText(/^New password \(/), next)
  await user.type(screen.getByLabelText('New password again'), again)
  await user.click(screen.getByRole('button', { name: 'Change password' }))
}

describe('ChangePassword', () => {
  beforeEach(() => {
    holder.api = createFakeApi({})
  })

  it('stays out of the way until asked for', () => {
    renderWithProviders(<ChangePassword />)
    expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument()
  })

  it('sends the old and new password and confirms', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ChangePassword />)
    await fill(user)
    await waitFor(() =>
      expect(holder.api.writes()).toEqual([
        { method: 'POST', path: '/api/auth/password', body: { currentPassword: 'old-password-123', newPassword: 'a-new-password-1' } },
      ]),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(/Password changed/)
  })

  it('sends nothing when the two new passwords differ', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ChangePassword />)
    await fill(user, 'a-new-password-1', 'a-new-password-2')
    expect(await screen.findByRole('alert')).toHaveTextContent(/not the same/)
    expect(holder.api.writes()).toHaveLength(0)
  })

  it('shows the API’s reason, such as a wrong current password', async () => {
    holder.api = createFakeApi({}, { writeError: 'Your current password is not right', status: 400 })
    const user = userEvent.setup()
    renderWithProviders(<ChangePassword />)
    await fill(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('Your current password is not right')
  })
})
