import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, type ReactNode } from 'react'
import { api } from '@/lib/api'
import { errorMessage } from '@/lib/errors'
import { AuthContext, type AuthState, type AuthUser } from './auth-context'

interface Me {
  user: AuthUser | null
  isStaff: boolean
  farmIds: string[]
}

const SIGNED_OUT: Me = { user: null, isStaff: false, farmIds: [] }

export default function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()

  // Who is signed in? The API reads the sign-in cookie and answers, roles included.
  const me = useQuery({
    queryKey: ['me'],
    queryFn: () => api<Me>('GET', '/api/auth/me'),
    staleTime: 5 * 60_000,
  })

  const signIn = useCallback(
    async (email: string, password: string) => {
      try {
        const result = await api<Me>('POST', '/api/auth/login', { email: email.trim(), password })
        queryClient.setQueryData(['me'], result)
        return null
      } catch (error) {
        return errorMessage(error)
      }
    },
    [queryClient],
  )

  const signOut = useCallback(async () => {
    try {
      await api('POST', '/api/auth/logout')
    } finally {
      // Forget everything that was loaded for this person, then remember we are signed out.
      queryClient.clear()
      queryClient.setQueryData(['me'], SIGNED_OUT)
    }
  }, [queryClient])

  const value = useMemo<AuthState>(
    () => ({
      user: me.data?.user ?? null,
      loading: me.isPending,
      isStaff: me.data?.isStaff ?? false,
      farmIds: me.data?.farmIds ?? [],
      signIn,
      signOut,
    }),
    [me.data, me.isPending, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
