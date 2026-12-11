import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export interface Account {
  id: string
  email: string
  isStaff: boolean
  twoFactor?: boolean
  createdAt: string
  farmIds: string[]
}

export interface NewAccount {
  email: string
  password: string
  isStaff?: boolean
  farmId?: string
}

// Staff only: the API refuses everyone else.
export function useAccounts() {
  return useQuery({
    queryKey: ['users'],
    queryFn: () => api<Account[]>('GET', '/api/users'),
  })
}

export function useCreateAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (account: NewAccount) => api('POST', '/api/users', account),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['users'] }),
      queryClient.invalidateQueries({ queryKey: ['farm-members'] }),
    ]),
  })
}

// A new temporary password for someone who forgot theirs. It signs them out everywhere.
export function useSetTemporaryPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) => api('POST', `/api/users/${id}/password`, { password }),
  })
}

export function useDeleteAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api('DELETE', `/api/users/${id}`),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['users'] }),
      queryClient.invalidateQueries({ queryKey: ['farm-members'] }),
    ]),
  })
}

// A person changing their own password.
export function useChangePassword() {
  return useMutation({
    mutationFn: (v: { currentPassword: string; newPassword: string }) => api('POST', '/api/auth/password', v),
  })
}
