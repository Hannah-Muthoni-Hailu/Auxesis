import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Farm } from '@/lib/batches'

export function useFarms() {
  return useQuery({
    queryKey: ['farms'],
    queryFn: () => api<Farm[]>('GET', '/api/farms'),
  })
}

export interface FarmMember {
  farm_id: string
  user_id: string
  email: string
}

// Staff only: the API refuses everyone else.
export function useFarmMembers(enabled: boolean) {
  return useQuery({
    queryKey: ['farm-members'],
    enabled,
    queryFn: () => api<FarmMember[]>('GET', '/api/farm-members'),
  })
}

export interface NewFarm {
  name: string
  county: string
  farmer: string | null
  is_own_farm: boolean
}

export function useAddFarm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (farm: NewFarm) => api('POST', '/api/farms', farm),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['farms'] }),
  })
}

export function useLinkFarmer(farmId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (email: string) => api('POST', `/api/farms/${farmId}/members`, { email }),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['farm-members'] }),
      queryClient.invalidateQueries({ queryKey: ['users'] }),
    ]),
  })
}

export function useUnlinkFarmer(farmId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) => api('DELETE', `/api/farms/${farmId}/members/${userId}`),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['farm-members'] }),
      queryClient.invalidateQueries({ queryKey: ['users'] }),
    ]),
  })
}
