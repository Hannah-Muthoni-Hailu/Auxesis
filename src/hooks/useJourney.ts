import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  type FarmInputPayload,
  type JourneyEventPayload,
  type PublicFarmInput,
  type PublicJourneyEvent,
  type StaffFarmInput,
  type StaffJourneyEvent,
} from '@/lib/journey'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'

// ---- Public: read through the views, which expose only the public columns.

export function usePublicJourney(batchCode: string) {
  return useQuery({
    queryKey: ['public-journey', batchCode],
    enabled: isSupabaseConfigured && batchCode !== '',
    queryFn: async (): Promise<PublicJourneyEvent[]> => {
      const { data, error } = await supabase
        .from('public_journey_events')
        .select('*')
        .eq('batch_code', batchCode)
      if (error) throw error
      return ((data ?? []) as PublicJourneyEvent[]).sort((a, b) => a.occurred_on.localeCompare(b.occurred_on))
    },
  })
}

export function usePublicFarmInputs(batchCode: string) {
  return useQuery({
    queryKey: ['public-farm-inputs', batchCode],
    enabled: isSupabaseConfigured && batchCode !== '',
    queryFn: async (): Promise<PublicFarmInput[]> => {
      const { data, error } = await supabase
        .from('public_farm_inputs')
        .select('*')
        .eq('batch_code', batchCode)
      if (error) throw error
      return ((data ?? []) as PublicFarmInput[]).sort((a, b) => a.applied_on.localeCompare(b.applied_on))
    },
  })
}

// ---- Staff and the farmer who owns the batch: full records.

export function useBatchRecords(batchId: string) {
  return useQuery({
    queryKey: ['records', batchId],
    enabled: isSupabaseConfigured && batchId !== '',
    queryFn: async () => {
      const [events, inputs] = await Promise.all([
        supabase.from('batch_journey_events').select('*').eq('batch_id', batchId).order('occurred_on'),
        supabase.from('farm_inputs').select('*').eq('batch_id', batchId).order('applied_on'),
      ])
      if (events.error) throw events.error
      if (inputs.error) throw inputs.error
      return {
        events: (events.data ?? []) as StaffJourneyEvent[],
        inputs: (inputs.data ?? []) as StaffFarmInput[],
      }
    },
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
    mutationFn: async (payload: JourneyEventPayload) => {
      const { error } = await supabase.from('batch_journey_events').insert({ ...payload, batch_id: batchId })
      if (error) throw error
    },
    onSuccess: () => invalidateRecords(queryClient, batchId),
  })
}

export function useAddFarmInput(batchId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: FarmInputPayload) => {
      const { error } = await supabase.from('farm_inputs').insert({ ...payload, batch_id: batchId })
      if (error) throw error
    },
    onSuccess: () => invalidateRecords(queryClient, batchId),
  })
}

// Removing a record. The database refuses it for anyone without access, so "nothing removed"
// means the person may not remove it.
export function useDeleteRecord(batchId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ table, id }: { table: 'batch_journey_events' | 'farm_inputs'; id: string }) => {
      const { data, error } = await supabase.from(table).delete().eq('id', id).select('id')
      if (error) throw error
      if (!data || data.length === 0) throw new Error('You cannot remove this record.')
    },
    onSuccess: () => invalidateRecords(queryClient, batchId),
  })
}
