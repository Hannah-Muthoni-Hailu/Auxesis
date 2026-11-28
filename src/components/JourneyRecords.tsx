import { usePublicFarmInputs, usePublicJourney } from '@/hooks/useJourney'
import { useT } from '@/i18n'
import { formatDate } from '@/lib/batches'
import { inputLabels, journeyLabels, type FarmInputType, type JourneyEventType } from '@/lib/journey'

// The steps after harvest and the farm inputs recorded for one batch, as shown to the public.
export default function JourneyRecords({ batchCode }: { batchCode: string }) {
  const t = useT()
  const journey = usePublicJourney(batchCode)
  const inputs = usePublicFarmInputs(batchCode)

  return (
    <div className="mt-6 grid gap-6 border-t border-line pt-6 md:grid-cols-2">
      <section>
        <h3 className="text-base font-semibold">{t('Journey')}</h3>
        {journey.data && journey.data.length > 0 ? (
          <ul className="mt-3 space-y-2 text-sm">
            {journey.data.map((e) => (
              <li key={`${e.event_type}-${e.occurred_on}`} className="flex flex-wrap gap-x-2">
                <span className="font-medium">{t(journeyLabels[e.event_type as JourneyEventType])}</span>
                <span className="text-bark-soft">
                  {formatDate(e.occurred_on)}
                  {e.location ? ` · ${e.location}` : ''}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-bark-soft">{t('No journey records yet.')}</p>
        )}
      </section>

      <section>
        <h3 className="text-base font-semibold">{t('Farm records')}</h3>
        {inputs.data && inputs.data.length > 0 ? (
          <ul className="mt-3 space-y-2 text-sm">
            {inputs.data.map((i) => (
              <li key={`${i.input_type}-${i.applied_on}`} className="flex flex-wrap gap-x-2">
                <span className="font-medium">{t(inputLabels[i.input_type as FarmInputType])}</span>
                <span className="text-bark-soft">{formatDate(i.applied_on)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-bark-soft">{t('No farm records yet.')}</p>
        )}
      </section>
    </div>
  )
}
