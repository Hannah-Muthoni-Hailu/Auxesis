import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { RegistrationPayload } from '@/lib/farmerRegistration'

export interface FarmerRegistration extends RegistrationPayload {
  id: string
  created_at: string
}

// Anyone may register. Nothing is sent back: visitors cannot read the list.
export function useSubmitRegistration() {
  return useMutation({
    mutationFn: (payload: RegistrationPayload) => api('POST', '/api/registrations', payload),
  })
}

// Staff only: the API refuses everyone else.
export function useFarmerRegistrations() {
  return useQuery({
    queryKey: ['farmer-registrations'],
    queryFn: () => api<FarmerRegistration[]>('GET', '/api/registrations'),
  })
}

export function useDeleteRegistration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api('DELETE', `/api/registrations/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['farmer-registrations'] }),
  })
}
