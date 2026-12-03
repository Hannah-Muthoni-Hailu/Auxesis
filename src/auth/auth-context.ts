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
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)
