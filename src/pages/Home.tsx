import { Handshake, QrCode, Sprout, Store, Truck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import farm from '@/assets/karatina-farm.jpg'
import FeaturedNotice from '@/components/FeaturedNotice'
import Reveal from '@/components/Reveal'
import { audiences, whatWeDo } from '@/data/home'
import { defaultDescription } from '@/config/seo'
import { useT } from '@/i18n'
import { usePageMeta } from '@/lib/usePageMeta'

// One icon per card or step, in the same order as the data in data/home.ts.
const audienceIcons = [Store, Sprout]
const stepIcons = [Sprout, Handshake, Truck]

function IconBadge({ children }: { children: ReactNode }) {
  return (
    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-olive/10 text-olive-dark">
      {children}
    </span>
  )
}

export default function Home() {
  const t = useT()
  usePageMeta({ description: t(defaultDescription) })
  return (
    <>
      <section className="container-x grid gap-10 pt-14 pb-10 md:grid-cols-[1.2fr_1fr] md:items-end md:pt-16">
        <div className="hero-in">
          <p className="eyebrow">{t('Karatina, Nyeri · Marikiti, Nairobi')}</p>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.1] md:text-6xl">
            {t('Fresh Kenyan produce, traced from farm to market.')}
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            {t('Grown in Karatina and sourced from trusted farmers, delivered to Marikiti and beyond.')}
          </p>
        </div>
        <img
          src={farm}
          alt={t('Capsicum greenhouse at the Auxesis Karatina farm')}
          width={1280}
          height={960}
          className="hero-img aspect-[4/3] w-full rounded-2xl object-cover"
        />
      </section>

      <section className="container-x mt-16 grid gap-4 md:mt-20 md:grid-cols-2">
        {audiences.map((x, i) => {
          const Icon = audienceIcons[i]
          return (
            <Reveal key={x.title} delay={i * 120} className="h-full">
              <Link
                to={x.to}
                className="card-lift group flex h-full gap-5 rounded-2xl border bg-card p-6 hover:border-primary"
              >
                <IconBadge>
                  <Icon size={22} aria-hidden />
                </IconBadge>
                <div>
                  <p className="eyebrow">{t(x.tag)}</p>
                  <h2 className="mt-1 text-2xl font-bold">{t(x.title)}</h2>
                  <p className="mt-2 text-muted-foreground">{t(x.text)}</p>
                  <p className="mt-4 font-medium text-olive-dark group-hover:underline">{t(x.cta)} →</p>
                </div>
              </Link>
            </Reveal>
          )
        })}
      </section>

      <section className="container-x mt-16 md:mt-20">
        <Reveal>
          <p className="eyebrow">{t('What we do')}</p>
        </Reveal>
        <div className="mt-6 grid gap-8 md:grid-cols-3">
          {whatWeDo.map((x, i) => {
            const Icon = stepIcons[i]
            return (
              <Reveal key={x.n} delay={i * 120}>
                <div className="border-t-2 border-sun pt-5">
                  <div className="flex items-center gap-3">
                    <IconBadge>
                      <Icon size={22} aria-hidden />
                    </IconBadge>
                    <span className="font-display text-sun-dark">{x.n}</span>
                  </div>
                  <h3 className="mt-4 text-2xl font-bold">{t(x.title)}</h3>
                  <p className="mt-2 text-muted-foreground">{t(x.text)}</p>
                </div>
              </Reveal>
            )
          })}
        </div>
      </section>

      <section className="container-x mt-16 md:mt-20">
        <Reveal>
          <div className="rounded-2xl bg-cream-dark p-8 md:p-12">
            <div className="flex items-center gap-3">
              <IconBadge>
                <QrCode size={22} aria-hidden />
              </IconBadge>
              <p className="eyebrow">{t('Traceability')}</p>
            </div>
            <h2 className="mt-4 text-3xl font-bold md:text-4xl">{t('Every crate has a record')}</h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              {t('Every batch has a code. Look it up to see where it was grown.')}
            </p>
            <Link
              to="/traceability"
              className="mt-6 inline-flex rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground hover:bg-olive-dark"
            >
              {t('Trace a batch')}
            </Link>
          </div>
        </Reveal>
      </section>
      <FeaturedNotice />
    </>
  )
}
