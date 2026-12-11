import { ChevronDown, MessageCircle, Search } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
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
    <section className="container-page py-14">
      <p className="eyebrow">{t('Grower guide')}</p>
      <h1 className="mt-2 text-4xl font-extrabold md:text-5xl">{t('Crop Doctor')}</h1>
      <p className="mt-4 max-w-3xl text-bark-soft">
        {t('Spot the problem, find the cause, and see what to do. Search for what you can see on the plant, or filter by crop and type.')}
      </p>

      <div className="mt-8 space-y-4">
        <label className="relative block max-w-xl">
          <span className="sr-only">{t('Search problems')}</span>
          <Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-bark-soft" />
          <input
            type="search"
            className="input pl-10"
            placeholder={t('Try: silvery leaves, black spots, tunnels')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('Type')}>
          <span className="mr-1 text-sm font-semibold">{t('Type')}</span>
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
          <span className="mr-1 text-sm font-semibold">{t('Crop')}</span>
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

      <p className="mt-6 text-sm text-bark-soft" aria-live="polite">
        {t('{count} of {total} problems shown', { count: rows.length, total: problems.length })}
        {filtered && (
          <>
            {' · '}
            <button
              type="button"
              className="font-semibold text-olive-dark hover:underline"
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

      <div className="card mt-3 overflow-hidden">
        <table className="w-full text-left text-sm max-md:block">
          <thead className="bg-cream-dark text-xs uppercase tracking-wide text-bark-soft max-md:hidden">
            <tr>
              <th scope="col" className="px-4 py-3">{t('Problem')}</th>
              <th scope="col" className="px-4 py-3">{t('Affects')}</th>
              <th scope="col" className="px-4 py-3">{t('What you see')}</th>
              <th scope="col" className="px-4 py-3">{t('What to do')}</th>
              <th scope="col" className="w-12 px-4 py-3"><span className="sr-only">{t('Show details')}</span></th>
            </tr>
          </thead>
          <tbody className="max-md:block">
            {rows.map((p) => {
              const expanded = open === p.id
              return (
                <Fragment key={p.id}>
                  <tr className="border-t border-border align-top max-md:block max-md:space-y-2 max-md:p-4">
                    <th scope="row" className="px-4 py-4 font-semibold max-md:block max-md:p-0">
                      {p.name}
                      <span className="ml-2 inline-block rounded-full bg-cream-dark px-2 py-0.5 text-xs font-medium text-olive-dark">{t(p.kind)}</span>
                    </th>
                    <td className="px-4 py-4 max-md:block max-md:p-0">
                      <span className="mr-1 text-xs font-semibold uppercase text-bark-soft md:hidden">{t('Affects')}: </span>
                      {p.crops.map((c) => t(c)).join(', ')}
                    </td>
                    <td className="px-4 py-4 max-md:block max-md:p-0">{p.signs}</td>
                    <td className="px-4 py-4 max-md:block max-md:p-0">
                      {p.actions.length > 0 ? p.actions[0] : t('See details')}
                    </td>
                    <td className="px-4 py-4 max-md:block max-md:p-0">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 font-semibold text-olive-dark"
                        aria-expanded={expanded}
                        aria-controls={`more-${p.id}`}
                        aria-label={`${t(expanded ? 'Hide details' : 'Show details')}: ${p.name}`}
                        onClick={() => setOpen(expanded ? null : p.id)}
                      >
                        <span className="md:hidden">{t(expanded ? 'Hide details' : 'Show details')}</span>
                        <ChevronDown size={18} aria-hidden className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
                      </button>
                    </td>
                  </tr>
                  {expanded && (
                    <tr id={`more-${p.id}`} className="bg-cream-dark/40 max-md:block">
                      <td colSpan={5} className="space-y-4 px-4 py-5 max-md:block">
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
                                <li key={x.group}><span className="font-medium">{x.group}:</span> {x.ingredients}</li>
                              ))}
                            </ul>
                          )}
                          {p.caution && <p className="mt-2 font-semibold text-sun-dark">{p.caution}</p>}
                        </Detail>
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="p-6 text-sm text-bark-soft">{t('Nothing matches. Try fewer words, or clear the filters.')}</p>
        )}
      </div>

      <div className="card mt-8 max-w-3xl space-y-3 p-6 text-sm text-bark-soft">
        <p>
          <strong className="text-bark">{t('Before you spray:')}</strong>{' '}
          {t('This table is a guide, not a prescription. Spray groups are listed so you can ask an agrovet for a registered product. Always follow the product label, the rate and the days to wait before harvest.')}
        </p>
        <p>
          {t('Information summarised from')}{' '}
          <a href={SOURCE} target="_blank" rel="noopener noreferrer" className="font-semibold text-olive-dark hover:underline">AgroPests</a>.
        </p>
        <a href={whatsappLink('Hello Auxesis, I have a crop problem I would like advice on.')} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          <MessageCircle size={18} /> {t('Ask us on WhatsApp')}
        </a>
      </div>
    </section>
  )
}

function Detail({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-bark-soft">{title}</h3>
      <div className="mt-1 text-sm">{children}</div>
    </div>
  )
}
