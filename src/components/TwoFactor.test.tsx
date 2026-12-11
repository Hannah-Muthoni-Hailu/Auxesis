import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { renderWithProviders } from '@/test/render'
import TwoFactor from './TwoFactor'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi, auth: {} as Record<string, unknown> }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))
vi.mock('@/auth/useAuth', () => ({ useAuth: () => holder.auth }))

describe('TwoFactor', () => {
  beforeEach(() => {
    holder.api = createFakeApi()
    holder.auth = { twoFactor: false, isStaff: false }
  })

  it('walks through turning codes on, then shows the recovery codes once', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TwoFactor />)
    await user.click(screen.getByRole('button', { name: /Turn on sign-in codes/ }))

    expect(await screen.findByText(/Key: JBSWY3DPEHPK3PXP/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('6-digit code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Turn on' }))

    expect(await screen.findByText('AAAAA-BBBBB')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(10)
    expect(holder.api.writes()).toEqual([
      { method: 'POST', path: '/api/auth/2fa/setup', body: undefined },
      { method: 'POST', path: '/api/auth/2fa/enable', body: { code: '123456' } },
    ])
    await user.click(screen.getByRole('button', { name: 'I have saved them' }))
    expect(screen.queryByText('AAAAA-BBBBB')).not.toBeInTheDocument()
  })

  it('recommends it for staff', () => {
    holder.auth = { twoFactor: false, isStaff: true }
    renderWithProviders(<TwoFactor />)
    expect(screen.getByRole('button', { name: /recommended for staff/ })).toBeInTheDocument()
  })

  it('needs the password and a code to turn them off', async () => {
    holder.auth = { twoFactor: true, isStaff: false }
    const user = userEvent.setup()
    renderWithProviders(<TwoFactor />)
    expect(await screen.findByText(/10 recovery codes left/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Turn off sign-in codes' }))
    await user.type(screen.getByLabelText('Your password'), 'my-password-1')
    await user.type(screen.getByLabelText(/A current code/), '654321')
    await user.click(screen.getByRole('button', { name: 'Turn off' }))
    expect(holder.api.writes()).toEqual([{ method: 'POST', path: '/api/auth/2fa/disable', body: { password: 'my-password-1', code: '654321' } }])
  })
})
