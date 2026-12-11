import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

// Sign-in codes (an authenticator app) for the person who is signed in.

export function useStartTwoFactor() {
  return useMutation({ mutationFn: () => api<{ secret: string; uri: string }>('POST', '/api/auth/2fa/setup') })
}

export function useEnableTwoFactor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (code: string) => api<{ recoveryCodes: string[] }>('POST', '/api/auth/2fa/enable', { code }),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['me'] }), queryClient.invalidateQueries({ queryKey: ['recovery-codes'] })]),
  })
}

export function useDisableTwoFactor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (v: { password: string; code: string }) => api('POST', '/api/auth/2fa/disable', v),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  })
}

export function useRecoveryCodesLeft(enabled: boolean) {
  return useQuery({
    queryKey: ['recovery-codes'],
    queryFn: () => api<{ remaining: number }>('GET', '/api/auth/2fa/recovery-codes'),
    enabled,
  })
}

// Staff only: someone lost their phone and has no recovery codes.
export function useResetTwoFactor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api('POST', `/api/users/${id}/2fa/reset`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })
}
