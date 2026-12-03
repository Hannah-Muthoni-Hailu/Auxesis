import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Batch, TracedBatch } from '@/lib/batches'

// Public read: anyone may view batches and farms.
export function useBatches() {
  return useQuery({
    queryKey: ['batches'],
    queryFn: () => api<Batch[]>('GET', '/api/batches'),
  })
}

// Batches staff chose to feature on the homepage: ready for market, not sold out.
// Newest market-ready first.
export function useFeaturedBatches() {
  return useQuery({
    queryKey: ['featured-batches'],
    queryFn: () => api<Batch[]>('GET', '/api/batches/featured'),
  })
}

// Look up one batch by its code, with the dates it reached each stage. null when there is no such batch.
export function useBatchByCode(code: string) {
  return useQuery({
    queryKey: ['batch-trace', code],
    enabled: code !== '',
    queryFn: () => api<TracedBatch | null>('GET', `/api/batches/by-code/${encodeURIComponent(code)}`),
  })
}
