import { ArrowRight, Sprout, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useFeaturedBatches } from '@/hooks/useBatches'
import { useT } from '@/i18n'
import { formatKg } from '@/lib/batches'

const SHOW_AFTER_MS = 2000 // Let the page settle before the notice appears.
const ROTATE_MS = 6000 // Time each product stays on screen when there are several.
const DISMISS_KEY = 'auxesis-notice-dismissed'

// Remembers a closed notice for this browser tab only, so it does not come back when the visitor
// moves around the site. A new visit shows it again.
function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

// A small card in the corner that announces batches staff have made available. It shows nothing
// unless staff have featured a batch, and it never claims a sale: it only says what is ready.
export default function FeaturedNotice() {
  const t = useT()
  const { data } = useFeaturedBatches()
  const items = data ?? []
  const [dismissed, setDismissed] = useState(readDismissed)
  const [ready, setReady] = useState(false)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), SHOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (items.length < 2) return
    const timer = setInterval(() => setIndex((i) => (i + 1) % items.length), ROTATE_MS)
    return () => clearInterval(timer)
  }, [items.length])

  if (dismissed || !ready || items.length === 0) return null
  const batch = items[index % items.length]

  const close = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Storage blocked: the notice just stays closed until the page is reloaded.
    }
    setDismissed(true)
  }

  return (
    <div
      role="region"
      aria-label={t('Now available')}
      className="notice-in fixed inset-x-4 bottom-4 z-40 rounded-2xl border bg-card p-4 shadow-lg md:inset-x-auto md:bottom-6 md:left-6 md:w-80"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-olive/10 text-olive-dark">
          <Sprout size={20} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{t('Now available')}</p>
          <p className="mt-1 font-semibold">
            {t(batch.crop)} · {formatKg(batch.quantity_kg)}
          </p>
          <p className="text-sm text-muted-foreground">
            {[batch.grade ? t('Grade {grade}', { grade: batch.grade }) : null, batch.farms?.county]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <Link
            to={`/quote?crop=${encodeURIComponent(batch.crop)}`}
            className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-olive-dark hover:underline"
          >
            {t('Request a quote')} <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label={t('Close')}
          className="-m-1 rounded-lg p-1 text-muted-foreground hover:text-foreground"
        >
          <X size={18} aria-hidden />
        </button>
      </div>
    </div>
  )
}
