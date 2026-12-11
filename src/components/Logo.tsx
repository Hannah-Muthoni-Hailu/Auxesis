import { Link } from 'react-router-dom'
import { site } from '@/config/site'
import { useT } from '@/i18n'

// The name is set in a script face so it reads as a wordmark. `onDark` is for the footer.
export default function Logo({ onDark = false }: { onDark?: boolean }) {
  const t = useT()
  return (
    <Link
      to="/"
      className="inline-flex items-baseline gap-2"
      aria-label={t('{name} home', { name: `${site.name} ${site.tagline}` })}
    >
      <span
        className={`font-logo text-[2.1rem] leading-none ${onDark ? 'text-white' : 'text-primary'}`}
        style={{ fontFamily: 'var(--font-logo)' }}
      >
        {site.name}
      </span>
      <span className={`text-[0.95rem] ${onDark ? 'text-white/85' : 'text-foreground'}`}>{t(site.tagline)}</span>
    </Link>
  )
}
