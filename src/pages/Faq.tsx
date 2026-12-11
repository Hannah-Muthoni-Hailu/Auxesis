import PageHeader from '@/components/PageHeader'
import FaqList from '@/components/FaqList'
import { site, whatsappLink } from '@/config/site'
import { faqGroups } from '@/data/faq'
import { useT } from '@/i18n'
import { usePageMeta } from '@/lib/usePageMeta'

export default function Faq() {
  const t = useT()
  usePageMeta({
    title: t('FAQ'),
    description: t('Answers for buyers and farmers: where our produce comes from, growing method, delivery beyond Nairobi, offtake, and payment terms.'),
  })

  return (
    <>
    <PageHeader eyebrow={t('Questions & answers')} title={t('Frequently asked questions')}>
      {t('Quick answers for buyers and for farmers. If yours is not here, call or message us.')}
    </PageHeader>
    <section className="container-page pt-12">
      <div className="grid items-start gap-12 md:grid-cols-2">
        {faqGroups.map((group) => (
          <div key={group.id} id={group.id} className="scroll-mt-24">
            <h2 className="text-3xl">{t(group.title)}</h2>
            <p className="mb-5 mt-1 text-muted-foreground">{t(group.intro)}</p>
            <FaqList items={group.items} />
          </div>
        ))}
      </div>

      <div className="mt-16 flex flex-col items-start justify-between gap-5 bg-primary p-8 text-white md:flex-row md:items-center">
        <h2 className="text-3xl">{t('Still have a question?')}</h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <a
            href={whatsappLink('Hello Auxesis, I have a question.')}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-light"
          >
            {t('Chat on WhatsApp')}
          </a>
          <a href={`tel:+${site.whatsappNumber}`} className="btn btn-outline-light">
            {t('Call {phone}', { phone: site.phone })}
          </a>
        </div>
      </div>
    </section>
    </>
  )
}
