import { Link } from 'react-router-dom'
import FeaturedNotice from '@/components/FeaturedNotice'
import MarketMap from '@/components/MarketMap'
import PriceTags, { SeeMore } from '@/components/PriceTags'
import Reveal from '@/components/Reveal'
import { site, whatsappLink } from '@/config/site'
import { defaultDescription } from '@/config/seo'
import { audiences } from '@/data/home'
import { useT } from '@/i18n'
import { usePageMeta } from '@/lib/usePageMeta'

const stallCrops = [
  { crop: 'Red Capsicum', photo: '/images/farm/red-capsicum-crates.jpg' },
  { crop: 'Local Cucumber', photo: '/images/produce/local-cucumber.jpg' },
  { crop: 'Butternuts', photo: '/images/produce/butternuts.jpg' },
]

export default function Home() {
  const t = useT()
  usePageMeta({ description: t(defaultDescription) })
  return (
    <>
      <section className="overflow-hidden bg-cream-dark">
        <div className="container-x grid items-center gap-10 py-14 md:grid-cols-2 md:py-20">
          <div className="hero-in">
            <h1 className="text-4xl md:text-6xl">{t('Fresh Kenyan produce, traced from farm to market.')}</h1>
            <p className="mt-5 max-w-xl text-lg text-[#3d4239]">
              {t('Grown in Karatina and sourced from trusted farmers, delivered to Marikiti and beyond.')}
            </p>
            <p className="mt-7 flex flex-wrap gap-3">
              <Link to="/tracker" className="btn btn-primary">
                {t("Get today's price")}
              </Link>
              <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                {t('Chat on WhatsApp')}
              </a>
            </p>
          </div>
          <img
            src="/images/farm/packing-shed.jpg"
            alt={t('Packing capsicum into crates in the packing shed')}
            width={1280}
            height={960}
            className="hero-img aspect-[4/3] w-full object-cover"
          />
        </div>
      </section>

      <section className="container-x mt-12 grid gap-5 md:grid-cols-2">
        {audiences.map((x) => (
          <div key={x.heading} className="card flex flex-col p-7">
            <h2 className="text-3xl">{t(x.heading)}</h2>
            <p className="mt-3 flex-1 text-[#3d4239]">{t(x.text)}</p>
            <p className="mt-6 text-center">
              <Link to={x.to} className={`btn ${x.primary ? 'btn-primary' : 'btn-secondary'}`}>
                {t(x.cta)}
              </Link>
            </p>
          </div>
        ))}
      </section>

      <section className="container-x mt-20">
        <h2 className="text-3xl md:text-4xl">{t('On the stall today')}</h2>
        <p className="mt-2 text-muted-foreground">{t('Guide prices set by Auxesis.')}</p>
        <div className="mt-8">
          <PriceTags crops={stallCrops} />
        </div>
        <SeeMore />
      </section>

      <section className="mt-20 bg-[#262b2b] py-16 text-white">
        <div className="container-x grid items-center gap-10 md:grid-cols-2">
          <Reveal>
            <h2 className="text-3xl md:text-5xl">{t('Every crate has a record')}</h2>
            <p className="mt-4 max-w-md text-[#d5d9d2]">
              {t('The label on the crate carries a code. Type it in and you see the farm, the crop, the grade and every date.')}
            </p>
            <p className="mt-6 flex flex-wrap gap-3">
              <Link to="/traceability" className="btn btn-light">
                {t('Look up a batch code')}
              </Link>
              <Link to="/tracker" className="btn btn-outline-light">
                {t('Open the Farm Tracker')}
              </Link>
            </p>
          </Reveal>
          <Reveal delay={120}>
            <div className="border border-[#dfe3da] bg-white p-7 text-foreground">
              <p className="font-display text-3xl text-primary">AUX-KAR-001</p>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
                {[
                  ['Crop', 'English Cucumber'],
                  ['Farm', 'Karatina (our own)'],
                  ['Grade', 'A'],
                ].map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-sm uppercase tracking-wider text-muted-foreground">{t(k)}</dt>
                    <dd>{t(v)}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-sm text-muted-foreground">{t('An example of a batch record.')}</p>
            </div>
          </Reveal>
        </div>
      </section>

      <div className="mt-20">
        <MarketMap />
      </div>
      <p className="sr-only">{site.stall}</p>
      <FeaturedNotice />
    </>
  )
}
