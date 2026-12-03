// Turns API and network errors into short messages a farmer can act on.
// Messages written by the API are already plain English, so most pass straight through.
export function errorMessage(error: unknown): string {
  const raw =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : ''
  const text = raw.toLowerCase()

  if (text.includes('failed to fetch') || text.includes('network'))
    return 'Could not reach the server. Check your internet connection and try again.'
  if (text.includes('no account found')) return 'No account exists for that email yet. Create it under Accounts first.'
  if (text === 'sign in to continue') return 'Your sign-in has expired. Please sign in again.'
  return raw || 'Something went wrong. Please try again.'
}
