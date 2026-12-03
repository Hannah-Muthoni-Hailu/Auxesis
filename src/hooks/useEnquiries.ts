import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { EnquiryPayload } from '@/lib/enquiry'

export interface Enquiry extends EnquiryPayload {
  id: string
  created_at: string
}

// Anyone may send an enquiry. Nothing is sent back: visitors cannot read the list.
export function useSubmitEnquiry() {
  return useMutation({
    mutationFn: (payload: EnquiryPayload) => api('POST', '/api/enquiries', payload),
  })
}

// Staff only: the API refuses everyone else.
export function useEnquiries() {
  return useQuery({
    queryKey: ['enquiries'],
    queryFn: () => api<Enquiry[]>('GET', '/api/enquiries'),
  })
}

export function useDeleteEnquiry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api('DELETE', `/api/enquiries/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['enquiries'] }),
  })
}
