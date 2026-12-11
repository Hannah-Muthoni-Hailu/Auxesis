import { useState } from 'react'
import { site } from '@/config/site'
import { useT } from '@/i18n'
import { mapsLink } from '@/data/locations'

interface Place {
  tab: string
  address: string[]
  hours: string[]
  note: string
  lat: number
  lon: number
  query: string
}

// Pins are approximate. Confirm the exact City Park spot with the client.
const places: Place[] = [
  {
    tab: 'Marikiti',
    address: ['Wakulima (Marikiti) Market', 'Haile Selassie Avenue, Nairobi'],
    hours: ['Monday to Saturday', '4:00am – 6:00pm'],
    note: 'Our main stall. Come early for the best choice.',
    lat: -1.28763,
    lon: 36.83243,
    query: 'Wakulima (Marikiti) Market, Haile Selassie Avenue, Nairobi',
  },
  {
    tab: 'City Park',
    address: ['City Park Market', 'Nairobi'],
    hours: ['Monday to Saturday', '4:00am – 6:00pm'],
    note: 'Same hours as Marikiti.',
    lat: -1.2635,
    lon: 36.818,
    query: 'City Park Market, Nairobi',
  },
  {
    tab: 'Karatina farm',
    address: ['Our farm', 'Karatina, Nyeri County'],
    hours: ['Monday to Saturday', '4:00am – 6:00pm'],
    note: 'Call first so we can arrange your visit.',
    lat: -0.48225,
    lon: 37.12522,
    query: 'Karatina, Nyeri County, Kenya',
  },
]

// A full-width map with a green panel on top. The tabs switch between our markets and the farm.
export default function MarketMap() {
  const t = useT()
  const [i, setI] = useState(0)
  const p = places[i]
  const d = 0.012
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${p.lon - d},${p.lat - d / 2},${p.lon + d},${p.lat + d / 2}&layer=mapnik&marker=${p.lat},${p.lon}`

  const onKey = (e: React.KeyboardEvent, k: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const next = (k + (e.key === 'ArrowRight' ? 1 : places.length - 1)) % places.length
    setI(next)
    document.getElementById(`market-tab-${next}`)?.focus()
  }

  return (
    <section className="relative" aria-labelledby="contact-info">
      <iframe title={t('Map of the selected market')} loading="lazy" src={src} className="block h-[460px] w-full border-0 md:h-[700px] bg-cream-dark" />
      <div className="bg-primary p-8 text-white md:absolute md:right-[max(1.25rem,calc((100%-75rem)/2+1.25rem))] md:top-1/2 md:w-[400px] md:-translate-y-1/2">
        <h2 id="contact-info" className="text-3xl">
          {t('Contact information')}
        </h2>
        <div role="tablist" aria-label={t('Markets')} className="mt-5 flex flex-wrap gap-2">
          {places.map((x, k) => (
            <button
              key={x.tab}
              id={`market-tab-${k}`}
              type="button"
              role="tab"
              aria-selected={k === i}
              aria-controls="market-pane"
              tabIndex={k === i ? 0 : -1}
              onClick={() => setI(k)}
              onKeyDown={(e) => onKey(e, k)}
              className={`border-2 border-white px-3 py-1 text-sm transition-colors duration-200 ${k === i ? 'bg-white text-primary' : 'hover:bg-white hover:text-primary'}`}
            >
              {t(x.tab)}
            </button>
          ))}
        </div>
        <div id="market-pane" role="tabpanel" aria-labelledby={`market-tab-${i}`} className="mt-5 space-y-4">
          <div>
            <p className="text-sm uppercase tracking-wider text-white/75">{t('Our address')}</p>
            {p.address.map((l) => (
              <p key={l}>{t(l)}</p>
            ))}
          </div>
          <div>
            <p className="text-sm uppercase tracking-wider text-white/75">{t('Phone number')}</p>
            <a href={`tel:+${site.whatsappNumber}`} className="hover:underline">
              {site.phone}
            </a>
          </div>
          <div>
            <p className="text-sm uppercase tracking-wider text-white/75">{t('Working hours')}</p>
            {p.hours.map((l) => (
              <p key={l}>{t(l)}</p>
            ))}
          </div>
          <p className="text-white/90">{t(p.note)}</p>
          <a href={mapsLink(p.query)} target="_blank" rel="noopener noreferrer" className="btn btn-light">
            {t('Open in Google Maps')}
          </a>
        </div>
      </div>
    </section>
  )
}

