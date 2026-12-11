import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Auth from './Auth'

const holder = vi.hoisted(() => ({ auth: {} as Record<string, unknown> }))
vi.mock('@/auth/useAuth', () => ({ useAuth: () => holder.auth }))

import type { SignInResult } from '@/auth/auth-context'

const signIn = vi.fn<(email: string, password: string) => Promise<SignInResult>>()
const signInWithCode = vi.fn<(challenge: string, code: string) => Promise<string | null>>()

function renderAuth() {
  return render(
    <MemoryRouter initialEntries={['/auth']}>
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route path="/portal" element={<p>Portal page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Sign-in page', () => {
  beforeEach(() => {
    signIn.mockReset()
    signInWithCode.mockReset()
    holder.auth = { user: null, loading: false, signIn, signInWithCode }
  })

  it('has no sign-up option, only sign-in', () => {
    renderAuth()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByText(/sign up|create an account|register/i)).not.toBeInTheDocument()
    expect(screen.getByText(/accounts are created by auxesis/i)).toBeInTheDocument()
  })

  it('shows a clear message for a wrong password', async () => {
    signIn.mockResolvedValue({ error: 'Wrong email or password.' })
    const user = userEvent.setup()
    renderAuth()

    await user.type(screen.getByLabelText('Email'), 'farmer@example.com')
    await user.type(screen.getByLabelText('Password'), 'nope')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password.')
    expect(signIn).toHaveBeenCalledWith('farmer@example.com', 'nope')
    expect(screen.queryByText('Portal page')).not.toBeInTheDocument()
  })

  it('goes to the portal after a successful sign-in', async () => {
    signIn.mockResolvedValue({ ok: true })
    const user = userEvent.setup()
    renderAuth()

    await user.type(screen.getByLabelText('Email'), 'farmer@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => expect(screen.getByText('Portal page')).toBeInTheDocument())
  })

  it('skips the form when already signed in', () => {
    holder.auth = { user: { id: 'u1', email: 'farmer@example.com' }, loading: false, signIn, signInWithCode }
    renderAuth()
    expect(screen.getByText('Portal page')).toBeInTheDocument()
  })

  it('asks for the code when the account has sign-in codes, then goes to the portal', async () => {
    signIn.mockResolvedValue({ challenge: 'pass-123' })
    signInWithCode.mockResolvedValue(null)
    const user = userEvent.setup()
    renderAuth()

    await user.type(screen.getByLabelText('Email'), 'staff@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByLabelText('Sign-in code')).toBeInTheDocument()
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
    expect(screen.queryByText('Portal page')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Sign-in code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Confirm code' }))

    expect(signInWithCode).toHaveBeenCalledWith('pass-123', '123456')
    await waitFor(() => expect(screen.getByText('Portal page')).toBeInTheDocument())
  })

  it('shows a wrong code and lets the person try again, and goes back to the password when the attempt ends', async () => {
    signIn.mockResolvedValue({ challenge: 'pass-123' })
    signInWithCode.mockResolvedValueOnce('That code is not right.').mockResolvedValueOnce('Too many wrong codes. Please enter your password again.')
    const user = userEvent.setup()
    renderAuth()

    await user.type(screen.getByLabelText('Email'), 'staff@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await user.type(await screen.findByLabelText('Sign-in code'), '000000')
    await user.click(screen.getByRole('button', { name: 'Confirm code' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('That code is not right.')
    expect(screen.getByLabelText('Sign-in code')).toHaveValue('')

    await user.type(screen.getByLabelText('Sign-in code'), '111111')
    await user.click(screen.getByRole('button', { name: 'Confirm code' }))
    expect(await screen.findByLabelText('Password')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('enter your password again')
  })
})
