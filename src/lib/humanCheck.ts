// Holds the one-time token from the Cloudflare Turnstile widget until a form is sent.
// Turnstile is switched on by setting VITE_TURNSTILE_SITE_KEY when the site is built.

export const turnstileSiteKey: string = (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? '').trim()

let token = ''
const resetters = new Set<() => void>()

export const setHumanToken = (value: string) => {
  token = value
}

/** Hands over the token once; a token cannot be used twice. */
export function takeHumanToken(): string {
  const t = token
  token = ''
  return t
}

/** Asks every widget on the page for a fresh token. */
export const resetHumanChecks = () => resetters.forEach((reset) => reset())

export function onHumanCheckReset(reset: () => void) {
  resetters.add(reset)
  return () => {
    resetters.delete(reset)
  }
}
