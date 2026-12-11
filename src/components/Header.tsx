import { Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { nav, site } from '@/config/site'
import { useLang } from '@/i18n'
import Logo from './Logo'

// A green strip with the stall address, hours, phone and language, then the menu. On phones the menu
// opens from a button. From the medium screen size up it is always shown in a row.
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
  const phoneHref = `tel:+${site.whatsappNumber}`

  return (
    <>
      <div className="bg-primary text-sm text-white">
        <div className="container-x flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
          <p>
            {t('Wakulima (Marikiti) Market, Nairobi')} · {t('Mon–Sat 4am–6pm')}
          </p>
          <p className="flex items-center gap-3">
            <a href={phoneHref} className="hover:underline">
              {t('Call {phone}', { phone: site.phone })}
            </a>
            <span aria-hidden>·</span>
            <span className="flex items-center gap-1">
              {(['en', 'sw'] as const).map((l, i) => (
                <span key={l} className="flex items-center gap-1">
                  {i > 0 && <span aria-hidden>|</span>}
                  <button
                    type="button"
                    onClick={() => setLang(l)}
                    aria-pressed={lang === l}
                    aria-label={l === 'en' ? 'English' : 'Kiswahili'}
                    className={`rounded px-1 ${lang === l ? 'underline underline-offset-4' : 'opacity-85 hover:opacity-100'}`}
                  >
                    {l.toUpperCase()}
                  </button>
                </span>
              ))}
            </span>
          </p>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b bg-background">
        <div className="container-x flex items-center justify-between gap-4 py-3">
          <Logo />

          <button
            ref={toggleRef}
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? t('Close menu') : t('Open menu')}
            className="grid h-11 w-11 place-items-center rounded border md:hidden"
          >
            {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
          </button>

          <div
            id="site-menu"
            className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full z-50 flex-col gap-5 border-b bg-background px-5 pb-6 pt-2 shadow-lg md:static md:flex md:flex-1 md:flex-row md:items-center md:justify-end md:gap-6 md:border-0 md:p-0 md:shadow-none`}
          >
            <nav className="flex flex-col text-base md:flex-row md:flex-wrap md:items-center md:gap-x-5 md:gap-y-2 md:text-[0.95rem]" aria-label={t('Main')}>
              {nav.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.to === '/'}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    `border-b-2 py-3 md:py-0.5 ${isActive ? 'border-primary text-primary' : 'border-transparent hover:border-primary'}`
                  }
                >
                  {t(n.label)}
                </NavLink>
              ))}
            </nav>
            <a href={phoneHref} className="btn btn-primary">
              {t('Call now')}
            </a>
          </div>
        </div>
      </header>
    </>
  )
}
