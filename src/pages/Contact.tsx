import { Link } from 'react-router-dom'
import MarketMap from '@/components/MarketMap'
import PageHeader from '@/components/PageHeader'
import { site, whatsappLink } from '@/config/site'
import { useT } from '@/i18n'
import { usePageMeta } from '@/lib/usePageMeta'

export default function Contact() {
  const t = useT()
  usePageMeta({
    title: t('Contact'),
    description: t('Call, WhatsApp or visit Auxesis at Wakulima (Marikiti) Market, Nairobi for wholesale orders, retail enquiries and farmer partnerships.'),
  })
  const phoneHref = `tel:+${site.whatsappNumber}`

  return (
    <>
      <PageHeader eyebrow={t('Get in touch')} title={t('Buy from us, or grow with us')} image={{ src: '/images/farm/greenhouse-peppers-portrait.jpg', alt: t('Peppers ripening in the greenhouse') }}>
        {t('Wholesale orders, retail enquiries and farmer partnerships. Talk to the {name} team.', { name: site.name })}
        <span className="mt-6 flex flex-wrap gap-3">
          <a
            href={whatsappLink('Hello Auxesis, I would like to enquire about your produce.')}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
          >
            {t('Chat on WhatsApp')}
          </a>
          <a href={phoneHref} className="btn btn-secondary">
            {t('Call {phone}', { phone: site.phone })}
          </a>
          <Link to="/quote" className="btn btn-secondary">
            {t('Request a quote')}
          </Link>
        </span>
      </PageHeader>

      <section className="container-x grid gap-5 py-12 md:grid-cols-3">
        <div className="card p-6">
          <h2 className="text-2xl">{t('Call or WhatsApp')}</h2>
          <a href={phoneHref} className="mt-2 block text-primary hover:underline">
            {site.phone}
          </a>
        </div>
        <div className="card p-6">
          <h2 className="text-2xl">{t('Email')}</h2>
          <a href={`mailto:${site.email}`} className="mt-2 block break-all text-primary hover:underline">
            {site.email}
          </a>
        </div>
        <div className="card p-6">
          <h2 className="text-2xl">{t('Trading hours')}</h2>
          <p className="mt-2 text-muted-foreground">{t(site.hours)}</p>
        </div>
      </section>

      <MarketMap />
    </>
  )
}
