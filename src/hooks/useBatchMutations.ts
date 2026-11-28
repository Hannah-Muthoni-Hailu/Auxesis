import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { BatchPayload } from '@/lib/batchForm'
import type { StagePatch } from '@/lib/batches'
import { supabase } from '@/lib/supabase'

const NOT_ALLOWED = 'You are not allowed to change this batch.'

// Batch changes affect the tracker and the homepage notice, so refresh both.
function invalidateBatches(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['batches'] }),
    queryClient.invalidateQueries({ queryKey: ['featured-batches'] }),
  ])
}

// Create a new batch, or update an existing one when `id` is given.
export function useSaveBatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id?: string; payload: BatchPayload }) => {
      if (id) {
        const { data, error } = await supabase
          .from('production_batches')
          .update(payload)
          .eq('id', id)
          .select('id')
        if (error) throw error
        // Row security hides rows you may not touch, so "nothing updated" means "not allowed".
        if (!data || data.length === 0) throw new Error(NOT_ALLOWED)
      } else {
        // No batch_code is sent: the database generates one.
        const { error } = await supabase.from('production_batches').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: () => invalidateBatches(queryClient),
  })
}

// Move a batch forward one stage.
export function useAdvanceBatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: StagePatch }) => {
      const { data, error } = await supabase
        .from('production_batches')
        .update(patch)
        .eq('id', id)
        .select('id')
      if (error) throw error
      if (!data || data.length === 0) throw new Error(NOT_ALLOWED)
    },
    onSuccess: () => invalidateBatches(queryClient),
  })
}

export function useDeleteBatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('production_batches')
        .delete()
        .eq('id', id)
        .select('id')
      if (error) throw error
      if (!data || data.length === 0) throw new Error('Only Auxesis staff can delete batches.')
    },
    onSuccess: () => invalidateBatches(queryClient),
  })
}

export interface BatchFlags {
  featured?: boolean
  sold_out?: boolean
}

// Staff only: show or hide a batch on the homepage, or mark it sold out. The database
// refuses the change for anyone who is not staff.
export function useSetBatchFlags() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, flags }: { id: string; flags: BatchFlags }) => {
      const { data, error } = await supabase
        .from('production_batches')
        .update(flags)
        .eq('id', id)
        .select('id')
      if (error) throw error
      if (!data || data.length === 0) throw new Error('Only Auxesis staff can change this.')
    },
    onSuccess: () => invalidateBatches(queryClient),
  })
}
