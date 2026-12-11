import { useMarketPrices } from '@/hooks/usePrices'
import { cropNames } from '@/data/products'
import { useT } from '@/i18n'
import { formatDate } from '@/lib/batches'
import { unitFor } from '@/lib/priceAlert'

// Guide prices for each crop, set by Auxesis staff. A dash means no price has been published yet.
export default function MarketBoard() {
  const t = useT()
  const { data } = useMarketPrices()
  const prices = new Map((data ?? []).map((p) => [p.crop, p]))
  const updated = (data ?? []).map((p) => p.updated_at).sort().at(-1)

  return (
    <div>
      <p className="eyebrow">{t('Market board')}</p>
      <h2 className="mt-2 text-3xl font-bold">{t('This week at Marikiti')}</h2>
      <div className="mt-6 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
        {cropNames.map((crop) => {
          const p = prices.get(crop)
          const trend = p?.previous_price != null && p.previous_price !== p.price_kes ? (p.price_kes > p.previous_price ? 'up' : 'down') : null
          return (
            <div key={crop} className="bg-card p-5">
              <p className="font-medium">{t(crop)}</p>
              <p className="mt-3 font-display text-3xl font-bold text-olive-dark">
                {p ? p.price_kes.toLocaleString('en-KE') : '—'}
                {trend && (
                  <span
                    className={`ml-2 text-base ${trend === 'up' ? 'text-green-700' : 'text-red-700'}`}
                    role="img"
                    aria-label={t(trend === 'up' ? 'Up from KSh {price}' : 'Down from KSh {price}', { price: p!.previous_price! })}
                  >
                    {trend === 'up' ? '▲' : '▼'}
                  </span>
                )}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{t(`KES per ${p?.unit ?? unitFor(crop)}`)}</p>
            </div>
          )
        })}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {updated
          ? t('Guide prices set by Auxesis. Last updated {date}.', { date: formatDate(updated.slice(0, 10)) })
          : t('Prices will appear here soon.')}
      </p>
    </div>
  )
}
