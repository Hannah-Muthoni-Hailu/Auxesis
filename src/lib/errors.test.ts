import { describe, expect, it } from 'vitest'
import { ApiError } from './api'
import { errorMessage } from './errors'

describe('friendly error messages', () => {
  it('passes the API’s own plain-English messages straight through', () => {
    expect(errorMessage(new ApiError(403, 'You are not allowed to change this batch.'))).toBe(
      'You are not allowed to change this batch.',
    )
    expect(errorMessage(new ApiError(401, 'Wrong email or password'))).toBe('Wrong email or password')
  })

  it('explains network and expired-sign-in problems', () => {
    expect(errorMessage(new ApiError(0, 'Failed to fetch'))).toMatch(/internet connection/)
    expect(errorMessage(new TypeError('Failed to fetch'))).toMatch(/internet connection/)
    expect(errorMessage(new ApiError(401, 'Sign in to continue'))).toMatch(/sign in again/)
  })

  it('points to Accounts when an email has no account', () => {
    expect(errorMessage(new ApiError(404, 'No account found for that email. Create the account first.'))).toMatch(/Accounts/)
  })

  it('falls back safely', () => {
    expect(errorMessage(null)).toBe('Something went wrong. Please try again.')
    expect(errorMessage({ message: 'Custom text' })).toBe('Custom text')
  })
})
