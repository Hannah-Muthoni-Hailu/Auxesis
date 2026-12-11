import { products } from '@/data/products'
import { useT } from '@/i18n'
import { formatDate } from '@/lib/batches'
import { useMarketPrices } from '@/hooks/usePrices'
import PriceTags from '@/components/PriceTags'

// Guide prices for each crop, set by Auxesis staff, shown as photo price tags.
export default function MarketBoard() {
  const t = useT()
  const { data } = useMarketPrices()
  const updated = (data ?? []).map((p) => p.updated_at).sort().at(-1)
  const crops = products.map((p) => ({ crop: p.name, photo: `/images/produce/${p.slug}.jpg` }))

  return (
    <div>
      <p className="eyebrow">{t('Market board')}</p>
      <h2 className="mt-2 text-3xl md:text-4xl">{t('This week at Marikiti')}</h2>
      <div className="mt-8">
        <PriceTags crops={crops} />
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        {updated
          ? t('Guide prices set by Auxesis. Last updated {date}.', { date: formatDate(updated.slice(0, 10)) })
          : t('Prices will appear here soon.')}
      </p>
    </div>
  )
}
