import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import {
  type FarmInputPayload,
  type JourneyEventPayload,
  type PublicFarmInput,
  type PublicJourneyEvent,
  type StaffFarmInput,
  type StaffJourneyEvent,
} from '@/lib/journey'

// ---- Public: the API returns only the columns visitors may see.

export function usePublicJourney(batchCode: string) {
  return useQuery({
    queryKey: ['public-journey', batchCode],
    enabled: batchCode !== '',
    queryFn: async () =>
      (await api<PublicJourneyEvent[]>('GET', `/api/journey/${encodeURIComponent(batchCode)}`)).sort((a, b) =>
        a.occurred_on.localeCompare(b.occurred_on),
      ),
  })
}

export function usePublicFarmInputs(batchCode: string) {
  return useQuery({
    queryKey: ['public-farm-inputs', batchCode],
    enabled: batchCode !== '',
    queryFn: async () =>
      (await api<PublicFarmInput[]>('GET', `/api/farm-inputs/${encodeURIComponent(batchCode)}`)).sort((a, b) =>
        a.applied_on.localeCompare(b.applied_on),
      ),
  })
}

// ---- Staff and the farmer who owns the batch: full records.

export function useBatchRecords(batchId: string) {
  return useQuery({
    queryKey: ['records', batchId],
    enabled: batchId !== '',
    queryFn: () => api<{ events: StaffJourneyEvent[]; inputs: StaffFarmInput[] }>('GET', `/api/batches/${batchId}/records`),
  })
}

// Refresh the editor, and the public journey and inputs for every batch.
function invalidateRecords(queryClient: ReturnType<typeof useQueryClient>, batchId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['records', batchId] }),
    queryClient.invalidateQueries({ queryKey: ['public-journey'] }),
    queryClient.invalidateQueries({ queryKey: ['public-farm-inputs'] }),
  ])
}

export function useAddJourneyEvent(batchId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: JourneyEventPayload) => api('POST', `/api/batches/${batchId}/journey-events`, payload),
    onSuccess: () => invalidateRecords(queryClient, batchId),
  })
}

export function useAddFarmInput(batchId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: FarmInputPayload) => api('POST', `/api/batches/${batchId}/farm-inputs`, payload),
    onSuccess: () => invalidateRecords(queryClient, batchId),
  })
}

export function useDeleteRecord(batchId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ table, id }: { table: 'batch_journey_events' | 'farm_inputs'; id: string }) =>
      api('DELETE', `/api/${table === 'farm_inputs' ? 'farm-inputs' : 'journey-events'}/${id}`),
    onSuccess: () => invalidateRecords(queryClient, batchId),
  })
}
