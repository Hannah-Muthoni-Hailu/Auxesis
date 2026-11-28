import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import Field from '@/components/Field'
import { useAddFarmInput, useAddJourneyEvent, useBatchRecords, useDeleteRecord } from '@/hooks/useJourney'
import { formatDate, todayISO } from '@/lib/batches'
import { errorMessage } from '@/lib/errors'
import {
  FARM_INPUTS,
  farmInputSchema,
  inputLabels,
  JOURNEY_EVENTS,
  journeyEventSchema,
  journeyLabels,
  toFarmInputPayload,
  toJourneyPayload,
  type FarmInputFormValues,
  type FarmInputType,
  type JourneyEventFormValues,
  type JourneyEventType,
} from '@/lib/journey'

// Staff and the farmer who owns the batch use this to record the journey and farm inputs.
export default function BatchRecords({ batchId }: { batchId: string }) {
  const records = useBatchRecords(batchId)
  const remove = useDeleteRecord(batchId)

  return (
    <div className="space-y-6 rounded-xl bg-cream-dark/60 p-4">
      <section className="space-y-4">
        <h3 className="font-semibold">Journey</h3>
        <JourneyForm batchId={batchId} />
        <RecordList
          empty="No journey steps recorded yet."
          items={(records.data?.events ?? []).map((e) => ({
            id: e.id,
            label: journeyLabels[e.event_type as JourneyEventType],
            detail: [formatDate(e.occurred_on), e.location, e.note].filter(Boolean).join(' · '),
          }))}
          onRemove={(id) => {
            if (window.confirm('Remove this journey step?')) remove.mutate({ table: 'batch_journey_events', id })
          }}
          loading={records.isPending}
        />
      </section>

      <section className="space-y-4">
        <h3 className="font-semibold">Farm records</h3>
        <p className="text-sm text-bark-soft">
          Spraying, fertiliser and irrigation. The public sees the type and date only. The product and
          safe-harvest date stay private.
        </p>
        <FarmInputForm batchId={batchId} />
        <RecordList
          empty="No farm records yet."
          items={(records.data?.inputs ?? []).map((i) => ({
            id: i.id,
            label: inputLabels[i.input_type as FarmInputType],
            detail: [
              formatDate(i.applied_on),
              i.product,
              i.safe_harvest_on ? `safe to harvest from ${formatDate(i.safe_harvest_on)}` : null,
              i.note,
            ]
              .filter(Boolean)
              .join(' · '),
          }))}
          onRemove={(id) => {
            if (window.confirm('Remove this farm record?')) remove.mutate({ table: 'farm_inputs', id })
          }}
          loading={records.isPending}
        />
      </section>

      {(records.isError || remove.isError) && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {errorMessage(records.error ?? remove.error)}
        </p>
      )}
    </div>
  )
}

function RecordList({
  items,
  empty,
  loading,
  onRemove,
}: {
  items: { id: string; label: string; detail: string }[]
  empty: string
  loading: boolean
  onRemove: (id: string) => void
}) {
  if (loading) return <p className="text-sm text-bark-soft">Loading…</p>
  if (items.length === 0) return <p className="text-sm text-bark-soft">{empty}</p>
  return (
    <ul className="space-y-2 text-sm">
      {items.map((item) => (
        <li key={item.id} className="flex items-start justify-between gap-3 rounded-lg bg-white px-3 py-2">
          <span>
            <span className="font-semibold">{item.label}</span>
            <span className="block text-bark-soft">{item.detail}</span>
          </span>
          <button type="button" className="shrink-0 text-red-700 hover:underline" onClick={() => onRemove(item.id)}>
            Remove
          </button>
        </li>
      ))}
    </ul>
  )
}

function JourneyForm({ batchId }: { batchId: string }) {
  const add = useAddJourneyEvent(batchId)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<JourneyEventFormValues>({
    resolver: zodResolver(journeyEventSchema),
    defaultValues: { event_type: 'collected', occurred_on: todayISO(), location: '', note: '' },
  })

  const onSubmit = handleSubmit((values) =>
    add.mutate(toJourneyPayload(values), { onSuccess: () => reset({ ...values, location: '', note: '' }) }),
  )

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-lg bg-white p-4 md:grid-cols-2" noValidate>
      <Field label="Step" htmlFor={`ev-type-${batchId}`} error={errors.event_type}>
        <select id={`ev-type-${batchId}`} className="input" {...register('event_type')}>
          {JOURNEY_EVENTS.map((e) => (
            <option key={e} value={e}>
              {journeyLabels[e]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Date" htmlFor={`ev-date-${batchId}`} error={errors.occurred_on}>
        <input id={`ev-date-${batchId}`} type="date" className="input" {...register('occurred_on')} />
      </Field>
      <Field label="Place (optional)" htmlFor={`ev-loc-${batchId}`} error={errors.location} hint="For example Karatina packhouse">
        <input id={`ev-loc-${batchId}`} className="input" {...register('location')} />
      </Field>
      <Field label="Note (optional)" htmlFor={`ev-note-${batchId}`} error={errors.note}>
        <input id={`ev-note-${batchId}`} className="input" {...register('note')} />
      </Field>
      {add.isError && (
        <p role="alert" className="text-sm text-red-800 md:col-span-2">
          {errorMessage(add.error)}
        </p>
      )}
      <div className="md:col-span-2">
        <button type="submit" className="btn btn-primary" disabled={add.isPending}>
          {add.isPending ? 'Saving…' : 'Add journey step'}
        </button>
      </div>
    </form>
  )
}

function FarmInputForm({ batchId }: { batchId: string }) {
  const add = useAddFarmInput(batchId)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FarmInputFormValues>({
    resolver: zodResolver(farmInputSchema),
    defaultValues: {
      input_type: 'spray',
      applied_on: todayISO(),
      product: '',
      safe_harvest_on: '',
      note: '',
    },
  })

  const onSubmit = handleSubmit((values) =>
    add.mutate(toFarmInputPayload(values), {
      onSuccess: () => reset({ ...values, product: '', safe_harvest_on: '', note: '' }),
    }),
  )

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-lg bg-white p-4 md:grid-cols-2" noValidate>
      <Field label="Type" htmlFor={`in-type-${batchId}`} error={errors.input_type}>
        <select id={`in-type-${batchId}`} className="input" {...register('input_type')}>
          {FARM_INPUTS.map((i) => (
            <option key={i} value={i}>
              {inputLabels[i]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Date applied" htmlFor={`in-date-${batchId}`} error={errors.applied_on}>
        <input id={`in-date-${batchId}`} type="date" className="input" {...register('applied_on')} />
      </Field>
      <Field label="Product (private)" htmlFor={`in-prod-${batchId}`} error={errors.product} hint="For example the spray brand">
        <input id={`in-prod-${batchId}`} className="input" {...register('product')} />
      </Field>
      <Field label="Safe to harvest from (private)" htmlFor={`in-safe-${batchId}`} error={errors.safe_harvest_on}>
        <input id={`in-safe-${batchId}`} type="date" className="input" {...register('safe_harvest_on')} />
      </Field>
      <div className="md:col-span-2">
        <Field label="Note (private, optional)" htmlFor={`in-note-${batchId}`} error={errors.note}>
          <input id={`in-note-${batchId}`} className="input" {...register('note')} />
        </Field>
      </div>
      {add.isError && (
        <p role="alert" className="text-sm text-red-800 md:col-span-2">
          {errorMessage(add.error)}
        </p>
      )}
      <div className="md:col-span-2">
        <button type="submit" className="btn btn-primary" disabled={add.isPending}>
          {add.isPending ? 'Saving…' : 'Add farm record'}
        </button>
      </div>
    </form>
  )
}
