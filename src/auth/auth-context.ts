import { createContext } from 'react'

export interface AuthUser {
  id: string
  email: string
}

export interface AuthState {
  /** The signed-in person, or null when signed out. */
  user: AuthUser | null
  /** True while we are still checking whether someone is signed in. */
  loading: boolean
  /** Auxesis team member: can manage every farm and batch. */
  isStaff: boolean
  /** Farms this account belongs to (farmers). */
  farmIds: string[]
  /** Sign-in codes are switched on for this account. */
  twoFactor: boolean
  /** Checks the password. Either signs in, asks for a code (`challenge`), or says what went wrong. */
  signIn: (email: string, password: string) => Promise<SignInResult>
  /** Second step: the code from the authenticator app, or a recovery code. Returns a problem, or null on success. */
  signInWithCode: (challenge: string, code: string) => Promise<string | null>
  signOut: () => Promise<void>
}

export type SignInResult = { ok: true } | { challenge: string } | { error: string }

export const AuthContext = createContext<AuthState | null>(null)
