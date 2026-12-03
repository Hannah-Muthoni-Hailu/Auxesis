import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { BatchPayload } from '@/lib/batchForm'
import type { StagePatch } from '@/lib/batches'

// Batch changes affect the tracker and the homepage notice, so refresh both.
function invalidateBatches(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['batches'] }),
    queryClient.invalidateQueries({ queryKey: ['featured-batches'] }),
  ])
}

// Create a new batch, or update an existing one when `id` is given.
// No batch_code is sent for a new batch: the API generates one.
export function useSaveBatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: BatchPayload }) =>
      id ? api('PATCH', `/api/batches/${id}`, payload) : api('POST', '/api/batches', payload),
    onSuccess: () => invalidateBatches(queryClient),
  })
}

// Move a batch forward one stage.
export function useAdvanceBatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: StagePatch }) => api('PATCH', `/api/batches/${id}`, patch),
    onSuccess: () => invalidateBatches(queryClient),
  })
}

export function useDeleteBatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api('DELETE', `/api/batches/${id}`),
    onSuccess: () => invalidateBatches(queryClient),
  })
}

export interface BatchFlags {
  featured?: boolean
  sold_out?: boolean
}

// Staff only: show or hide a batch on the homepage, or mark it sold out. The API refuses anyone else.
export function useSetBatchFlags() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, flags }: { id: string; flags: BatchFlags }) => api('PATCH', `/api/batches/${id}`, flags),
    onSuccess: () => invalidateBatches(queryClient),
  })
}
