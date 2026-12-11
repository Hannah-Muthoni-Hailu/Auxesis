import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { MarketPrice, PriceAlertPayload, StaffPriceAlert } from '@/lib/priceAlert'

// Public: the current guide prices.
export function useMarketPrices() {
  return useQuery({
    queryKey: ['market-prices'],
    queryFn: () => api<MarketPrice[]>('GET', '/api/market-prices'),
  })
}

// Public: ask to be messaged when a price moves. The cancel secret comes back once.
export function useCreatePriceAlert() {
  return useMutation({
    mutationFn: (payload: PriceAlertPayload) => api<{ id: string; cancelToken: string }>('POST', '/api/price-alerts', payload),
  })
}

export function useCancelPriceAlert() {
  return useMutation({
    mutationFn: (token: string) => api('POST', '/api/price-alerts/cancel', { token }),
  })
}

// ---- Staff only: the API refuses everyone else.

export function useSetPrice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ crop, price }: { crop: string; price: number }) =>
      api<MarketPrice & { fired: number; texted: number; waiting: number }>('PUT', `/api/market-prices/${encodeURIComponent(crop)}`, { price_kes: price }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['market-prices'] }),
        queryClient.invalidateQueries({ queryKey: ['price-alerts'] }),
      ]),
  })
}

export function usePriceAlerts() {
  return useQuery({
    queryKey: ['price-alerts'],
    queryFn: () => api<{ smsConfigured: boolean; alerts: StaffPriceAlert[] }>('GET', '/api/price-alerts'),
  })
}

export function useMarkAlertSent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api('POST', `/api/price-alerts/${id}/sent`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['price-alerts'] }),
  })
}

export function useDeletePriceAlert() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api('DELETE', `/api/price-alerts/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['price-alerts'] }),
  })
}
