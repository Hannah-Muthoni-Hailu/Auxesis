import PageHeader from '@/components/PageHeader'
import { Link } from 'react-router-dom'
import { site } from '@/config/site'
import { useT } from '@/i18n'
import { usePageMeta } from '@/lib/usePageMeta'

const sides = [
  {
    title: 'Karatina farm',
    text: 'Our own production base in Nyeri County: trial plots, staggered planting and reliable baseline volumes.',
  },
  {
    title: 'Farmer partnerships',
    text: 'We buy from contracted farmers at an agreed grade and price, and link farmers to buyers for crops we do not grow, with a fee only when a sale is completed.',
  },
  {
    title: 'Marikiti & City Park trading',
    text: 'Daily wholesale and retail sales from our stalls at Wakulima (Marikiti) Market and City Park, Nairobi.',
  },
]

const goals = [
  {
    title: 'Consistent quality',
    text: 'Clear grading standards per crop so buyers get the same product every week.',
  },
  {
    title: 'Fair farmer income',
    text: 'Direct buying that removes unnecessary middlemen from the chain.',
  },
  {
    title: 'Less post-harvest loss',
    text: 'Planned harvest windows matched to real market demand.',
  },
]

export default function About() {
  const t = useT()
  usePageMeta({
    title: t('About us'),
    description: t('Auxesis grows and trades fresh produce from Karatina, Nyeri County to Marikiti and City Park markets in Nairobi, working directly with Kenyan farmers.'),
  })
  return (
    <>
      <PageHeader eyebrow={t('Who we are')} title={`${site.name} ${site.tagline}`} image={{ src: '/images/farm/red-capsicum-hero.jpg', alt: t('Crates of red capsicum in the packing shed') }}>
        {t('We grow, buy and connect Kenyan fresh produce to market: cucumbers (local and English), red and yellow capsicum, chillies and butternuts, trading wholesale and retail at Marikiti and City Park, Nairobi.')}
      </PageHeader>

      <section className="container-page py-14">
        <h2 className="text-3xl md:text-4xl">{t('Two sides of the same supply chain')}</h2>
        <p className="mt-3 max-w-3xl text-bark-soft">
          {t('We produce on our own farm in Karatina, Nyeri County, and we aggregate from commercial growers and agri investors across Kenya. Growing ourselves keeps us honest about agronomy, timelines and quality; sourcing widely keeps supply steady through the seasons.')}
        </p>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {sides.map(({ title, text }) => (
            <div key={title} className="card space-y-3 p-7">
              <h3 className="text-2xl">{t(title)}</h3>
              <p className="text-muted-foreground">{t(text)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[#262b2b] text-white">
        <div className="container-page grid gap-6 py-14 md:grid-cols-[1.2fr_1fr] md:items-center">
          <div>
            <h2 className="text-3xl md:text-4xl">{t('Traceability is the product')}</h2>
            <p className="mt-3 text-[#d5d9d2]">
              {t('Every batch we handle is registered against a farm, a crop and a set of dates: planted, expected harvest, harvested, graded, market-ready and dispatched. Buyers can follow that record publicly on our farm tracker, with no guesswork about where produce came from or how fresh it is.')}
            </p>
          </div>
          <div className="md:justify-self-end">
            <Link to="/tracker" className="btn btn-light">
              {t('See the farm tracker')}
            </Link>
          </div>
        </div>
      </section>

      <section className="container-page py-14">
        <h2 className="text-3xl md:text-4xl">{t('What we are working towards')}</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {goals.map((g) => (
            <div key={g.title} className="border-t-[3px] border-primary pt-4">
              <h3 className="text-2xl">{t(g.title)}</h3>
              <p className="mt-1 text-muted-foreground">{t(g.text)}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
