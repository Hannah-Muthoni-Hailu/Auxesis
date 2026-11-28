import { Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { nav, site, whatsappLink } from '@/config/site'
import { useLang } from '@/i18n'
import Logo from './Logo'

// On phones the menu opens from a button. From the medium screen size up, it is always shown in a row.
export default function Header() {
  const { lang, setLang, t } = useLang()
  const [open, setOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)

  // Escape closes the menu and returns focus to the button that opened it.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const closeMenu = () => setOpen(false)

  return (
    <header className="relative border-b bg-background">
      <div className="container-x flex items-center justify-between gap-4 py-4">
        <Logo />

        <button
          ref={toggleRef}
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? t('Close menu') : t('Open menu')}
          className="grid h-11 w-11 place-items-center rounded-lg border md:hidden"
        >
          {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
        </button>

        <div
          id="site-menu"
          className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full z-50 flex-col gap-5 border-b bg-background px-5 pb-6 pt-2 shadow-lg md:static md:flex md:flex-1 md:flex-row md:items-center md:justify-end md:gap-6 md:border-0 md:p-0 md:shadow-none`}
        >
          <nav className="flex flex-col text-base md:flex-row md:flex-wrap md:items-center md:gap-x-5 md:gap-y-2 md:text-sm" aria-label={t('Main')}>
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === '/'}
                onClick={closeMenu}
                className={({ isActive }) =>
                  `py-3 md:py-0 ${isActive ? 'text-primary font-medium' : 'hover:text-primary'}`
                }
              >
                {t(n.label)}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <div className="flex overflow-hidden rounded-full border text-xs">
              {(['en', 'sw'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLang(l)}
                  aria-pressed={lang === l}
                  aria-label={l === 'en' ? 'English' : 'Kiswahili'}
                  className={`px-3 py-1.5 ${lang === l ? 'bg-primary text-primary-foreground' : ''}`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
            <a
              href={whatsappLink()}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('WhatsApp us on {phone}', { phone: site.phone })}
              className="rounded-full border border-foreground px-4 py-1.5 text-sm font-medium hover:bg-foreground hover:text-background"
            >
              {t('WhatsApp us')}
            </a>
          </div>
        </div>
      </div>
    </header>
  )
}
