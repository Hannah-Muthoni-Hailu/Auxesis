import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Product } from '@/data/products'
import { useT } from '@/i18n'

interface Props {
  product: Product
  showDetails?: boolean
}

export default function ProductCard({ product, showDetails = false }: Props) {
  const t = useT()
  // If no photo has been added for this crop, fall back to the coloured panel.
  const [hasPhoto, setHasPhoto] = useState(true)

  return (
    <article className="card flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[4/3] w-full" style={{ backgroundColor: product.color }}>
        {hasPhoto && (
          <img
            src={`/images/produce/${product.slug}.jpg`}
            alt={t(product.name)}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
            onError={() => setHasPhoto(false)}
          />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="text-2xl">{t(product.name)}</h3>
        <p className="flex-1 text-muted-foreground">{t(product.blurb)}</p>
        {showDetails && (
          <>
            <p className="eyebrow pt-1">
              {t(product.method)}
            </p>
            <p className="text-sm text-muted-foreground">{t(product.packNote)}</p>
            <Link
              to={`/quote?crop=${encodeURIComponent(product.name)}`}
              className="btn btn-secondary mt-4 self-center"
            >
              {t('Request a quote')}
            </Link>
          </>
        )}
      </div>
    </article>
  )
}
