import PageHeader from '@/components/PageHeader'
import { useSearchParams } from 'react-router-dom'
import QuoteForm from '@/components/QuoteForm'
import { site, whatsappLink } from '@/config/site'
import { useT } from '@/i18n'
import { usePageMeta } from '@/lib/usePageMeta'

export default function Quote() {
  const t = useT()
  usePageMeta({
    title: t('Request a quote'),
    description: t('Tell us the produce, quantity and delivery point you need and Auxesis will send a wholesale quote.'),
  })
  const [params] = useSearchParams()
  const crop = params.get('crop') ?? undefined

  return (
    <>
    <PageHeader eyebrow={t('Wholesale & bulk orders')} title={t('Request a quote')}>
      {t('Tell us what you need and we will come back with price, availability and delivery. Prices move with the market, so we quote each order.')}
    </PageHeader>
    <section className="container-page pt-12">
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <QuoteForm key={crop ?? 'none'} initialCrop={crop} />

        <aside className="space-y-4 self-start">
          <div className="bg-primary p-6 text-white">
            <h2 className="text-3xl">{t('Prefer to talk?')}</h2>
            <p className="mt-1">{t('We reply fastest on WhatsApp.')}</p>
            <div className="mt-4 flex flex-col gap-2">
              <a
                href={whatsappLink('Hello Auxesis, I would like a quote.')}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-light"
              >
                {t('Chat on WhatsApp')}
              </a>
              <a href={`tel:+${site.whatsappNumber}`} className="btn btn-light">
                {t('Call {phone}', { phone: site.phone })}
              </a>
            </div>
          </div>
        </aside>
      </div>
    </section>
    </>
  )
}
