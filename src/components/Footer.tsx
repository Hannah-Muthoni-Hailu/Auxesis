import { Link } from 'react-router-dom'
import { nav, site } from '@/config/site'
import { useT } from '@/i18n'
import { locations, mapsLink } from '@/data/locations'
import Logo from './Logo'

export default function Footer() {
  const t = useT()
  return (
    <footer className="mt-24 bg-[#262b2b] text-[#d5d9d2]">
      <div className="container-x grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-1">
          <Logo onDark />
          <p className="mt-3 text-sm">{t('Grower, offtaker and market link for Kenyan fresh produce.')}</p>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-white">{t('Pages')}</p>
          <ul className="space-y-2 text-sm">
            {nav.map((n) => (
              <li key={n.to}>
                <Link to={n.to} className="hover:text-white hover:underline">
                  {t(n.label)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-white">{t('Find us')}</p>
          <ul className="space-y-4 text-sm">
            {locations.map((loc) => (
              <li key={loc.name}>
                <p className="text-white">{loc.name}</p>
                <p>
                  {t(loc.note)} · {loc.area}
                </p>
                <a
                  href={mapsLink(loc.mapQuery)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#9fe08a] hover:underline"
                >
                  {t('Open in Maps')}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-white">{t('Contact')}</p>
          <p className="text-sm">WhatsApp: {site.phone}</p>
          <p className="text-sm">{site.email}</p>
        </div>
      </div>
    </footer>
  )
}
