import { useMemo, useState } from 'react'
import PageHeader from '@/components/PageHeader'
import { whatsappLink } from '@/config/site'
import { crops, kinds, matches, problems, type Kind } from '@/data/cropDoctor'
import { useT } from '@/i18n'
import { usePageMeta } from '@/lib/usePageMeta'

const SOURCE = 'https://agropests.com/blog'

// A look-up table of common crop pests and diseases. Visitors filter by crop and type, or
// type what they can see ("silvery leaves") and the matching rows stay. Each row opens for detail.
export default function CropDoctor() {
  const t = useT()
  usePageMeta({
    title: t('Crop Doctor'),
    description: t('A quick guide to common crop pests and diseases in Kenya: what you see, what causes it, what to do, and which spray groups are used.'),
  })
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<Kind | null>(null)
  const [crop, setCrop] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const rows = useMemo(() => problems.filter((p) => matches(p, query, kind, crop)), [query, kind, crop])
  const filtered = query.trim() !== '' || kind !== null || crop !== null

  return (
    <>
    <PageHeader eyebrow={t('Grower guide')} title={t('Crop Doctor')} image={{ src: '/images/greenhouse/2.jpg', alt: t('Greenhouse rows under agronomy monitoring') }}>
      {t('Spot the problem, find the cause, and see what to do. Search for what you can see on the plant, or filter by crop and type.')}
    </PageHeader>
    <section className="container-page pt-12 pb-4">
      <div className="space-y-4">
        <label className="relative block">
          <span className="sr-only">{t('Search problems')}</span>
          <input
            type="search"
            className="input"
            placeholder={t('Try: silvery leaves, black spots, tunnels')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('Type')}>
          <span className="mr-1 w-12 text-sm uppercase tracking-wider text-muted-foreground">{t('Type')}</span>
          <button type="button" className="chip" data-active={kind === null} aria-pressed={kind === null} onClick={() => setKind(null)}>
            {t('All')}
          </button>
          {kinds.map((k) => (
            <button key={k} type="button" className="chip" data-active={kind === k} aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}>
              {t(k)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('Crop')}>
          <span className="mr-1 w-12 text-sm uppercase tracking-wider text-muted-foreground">{t('Crop')}</span>
          <button type="button" className="chip" data-active={crop === null} aria-pressed={crop === null} onClick={() => setCrop(null)}>
            {t('All')}
          </button>
          {crops.map((c) => (
            <button key={c} type="button" className="chip" data-active={crop === c} aria-pressed={crop === c} onClick={() => setCrop(crop === c ? null : c)}>
              {t(c)}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-6 text-sm text-muted-foreground" aria-live="polite">
        {t('{count} of {total} problems shown', { count: rows.length, total: problems.length })}
        {filtered && (
          <>
            {' · '}
            <button
              type="button"
              className="font-semibold text-primary hover:underline"
              onClick={() => {
                setQuery('')
                setKind(null)
                setCrop(null)
              }}
            >
              {t('Clear filters')}
            </button>
          </>
        )}
      </p>

      <div className="mt-4 grid items-start gap-5 md:grid-cols-2">
        {rows.map((p) => {
          const expanded = open === p.id
          return (
            <article key={p.id} className="card p-7">
              <p className="eyebrow">{t(p.kind)}</p>
              <h2 className="mt-1 text-3xl">{p.name}</h2>
              <p className="mt-1 text-muted-foreground">{p.crops.map((c) => t(c)).join(', ')}</p>
              <p className="mt-4 text-sm uppercase tracking-wider text-muted-foreground">{t('What you see')}</p>
              <p>{p.signs}</p>
              <button
                type="button"
                className="btn btn-secondary mt-5"
                aria-expanded={expanded}
                aria-controls={`more-${p.id}`}
                aria-label={`${t(expanded ? 'Hide details' : 'Show details')}: ${p.name}`}
                onClick={() => setOpen(expanded ? null : p.id)}
              >
                {t(expanded ? 'Hide details' : 'Show details')}
              </button>
              {expanded && (
                <div id={`more-${p.id}`} className="mt-6 space-y-4 border-t pt-5">
                  <Detail title={t('Cause and spread')}>{p.cause}</Detail>
                  {p.detail && <Detail title={t('More detail')}>{p.detail}</Detail>}
                  {p.actions.length > 0 && (
                    <Detail title={t('What you can do')}>
                      <ul className="list-disc space-y-1 pl-5">
                        {p.actions.map((a) => <li key={a}>{a}</li>)}
                      </ul>
                    </Detail>
                  )}
                  <Detail title={t('Spray groups named in the source')}>
                    {p.treatments.length === 0 ? (
                      t('None. This problem is managed by prevention and by controlling thrips.')
                    ) : (
                      <ul className="space-y-1">
                        {p.treatments.map((x) => (
                          <li key={x.group}><span className="font-semibold">{x.group}:</span> {x.ingredients}</li>
                        ))}
                      </ul>
                    )}
                    {p.caution && <p className="mt-2 font-semibold text-primary">{p.caution}</p>}
                  </Detail>
                </div>
              )}
            </article>
          )
        })}
      </div>
      {rows.length === 0 && (
        <p className="card mt-4 p-6 text-muted-foreground">{t('Nothing matches. Try fewer words, or clear the filters.')}</p>
      )}

      <div className="card mt-10 max-w-3xl space-y-3 p-6 text-muted-foreground">
        <p>
          <strong className="font-semibold text-foreground">{t('Before you spray:')}</strong>{' '}
          {t('This table is a guide, not a prescription. Spray groups are listed so you can ask an agrovet for a registered product. Always follow the product label, the rate and the days to wait before harvest.')}
        </p>
        <p>
          {t('Information summarised from')}{' '}
          <a href={SOURCE} target="_blank" rel="noopener noreferrer" className="font-semibold text-olive-dark hover:underline">AgroPests</a>.
        </p>
        <a href={whatsappLink('Hello Auxesis, I have a crop problem I would like advice on.')} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          {t('Ask us on WhatsApp')}
        </a>
      </div>
    </section>
    </>
  )
}

function Detail({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="font-sans text-sm uppercase tracking-wider text-muted-foreground">{title}</h3>
      <div className="mt-1">{children}</div>
    </div>
  )
}
