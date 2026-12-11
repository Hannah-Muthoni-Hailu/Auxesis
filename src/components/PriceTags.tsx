import { Link } from 'react-router-dom'
import TrendArrow, { type Trend } from '@/components/TrendArrow'
import { useMarketPrices } from '@/hooks/usePrices'
import { useT } from '@/i18n'
import { unitFor } from '@/lib/priceAlert'

export interface TagCrop {
  crop: string
  photo: string
}

// Crops shown as a photo with a paper price tag. A dash means staff have not published a price yet.
export default function PriceTags({ crops }: { crops: TagCrop[] }) {
  const t = useT()
  const { data } = useMarketPrices()
  const prices = new Map((data ?? []).map((p) => [p.crop, p]))

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {crops.map(({ crop, photo }) => {
        const p = prices.get(crop)
        const trend: Trend | null =
          p?.previous_price == null ? null : p.price_kes === p.previous_price ? 'steady' : p.price_kes > p.previous_price ? 'up' : 'down'
        const unit = p?.unit ?? unitFor(crop)
        return (
          <figure key={crop} className="m-0">
            <img src={photo} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
            <figcaption className="-mt-6 ml-4 inline-flex flex-wrap items-baseline gap-x-2 border border-[#d9c98f] bg-[#f7efd2] px-4 py-2 shadow-sm">
              <span className="text-[0.95rem]">{t(crop)}</span>
              <span className="font-display text-xl font-semibold text-primary">
                {p ? `KES ${p.price_kes.toLocaleString('en-KE')}` : 'KES —'}
              </span>
              <span className="text-sm text-muted-foreground">{t(unit === 'piece' ? 'each' : `per ${unit}`)}</span>
              {trend && (
                <span className="self-center">
                  <TrendArrow trend={trend} />
                </span>
              )}
            </figcaption>
          </figure>
        )
      })}
    </div>
  )
}

export function SeeMore() {
  const t = useT()
  return (
    <p className="mt-10 text-center">
      <Link to="/tracker" className="btn btn-primary">
        {t('See more')}
      </Link>
    </p>
  )
}
