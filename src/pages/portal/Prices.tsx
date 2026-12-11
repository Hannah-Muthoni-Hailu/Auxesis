import { ArrowLeft, MessageCircle, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { cropNames } from '@/data/products'
import { useDeletePriceAlert, useMarketPrices, useMarkAlertSent, usePriceAlerts, useSetPrice } from '@/hooks/usePrices'
import { toInternationalPhone } from '@/lib/enquiry'
import { errorMessage } from '@/lib/errors'
import { alertWhatsAppText, unitFor, type StaffPriceAlert } from '@/lib/priceAlert'
import { usePageMeta } from '@/lib/usePageMeta'

function PriceRow({ crop, current }: { crop: string; current: number | undefined }) {
  const [value, setValue] = useState('')
  const set = useSetPrice()
  const price = Number(value)
  const valid = /^\d+$/.test(value.trim()) && price >= 1 && price <= 100_000

  return (
    <li className="card flex flex-wrap items-center gap-3 p-4">
      <div className="min-w-40 flex-1">
        <p className="font-semibold">{crop}</p>
        <p className="text-sm text-bark-soft">
          {current === undefined ? 'No price published' : `KSh ${current} per ${unitFor(crop)}`}
        </p>
      </div>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) set.mutate({ crop, price }, { onSuccess: () => setValue('') })
        }}
      >
        <label htmlFor={`price-${crop}`} className="sr-only">
          New price for {crop}
        </label>
        <input
          id={`price-${crop}`}
          inputMode="numeric"
          placeholder="New price"
          className="input w-28"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={!valid || set.isPending}>
          Update
        </button>
      </form>
      {set.isError && (
        <p role="alert" className="w-full text-sm text-red-700">
          {errorMessage(set.error)}
        </p>
      )}
      {set.isSuccess && set.data.fired > 0 && (
        <p role="status" className="w-full text-sm text-olive-dark">
          {set.data.fired} alert{set.data.fired === 1 ? '' : 's'} reached.{' '}
          {set.data.texted > 0 && `${set.data.texted} sent by text. `}
          {set.data.waiting > 0 && `${set.data.waiting} waiting for you to send below.`}
        </p>
      )}
    </li>
  )
}

function WaitingAlert({ a }: { a: StaffPriceAlert }) {
  const sent = useMarkAlertSent()
  const remove = useDeletePriceAlert()
  const link = `https://wa.me/${toInternationalPhone(a.phone)}?text=${encodeURIComponent(alertWhatsAppText(a, window.location.origin))}`
  return (
    <li className="card flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <p className="font-semibold">
          {a.crop}: KSh {a.price_at_trigger}
        </p>
        <p className="text-sm text-bark-soft">
          Wanted {a.direction} KSh {a.target_kes} · {a.phone}
        </p>
      </div>
      <div className="flex gap-2">
        <a href={link} target="_blank" rel="noopener noreferrer" className="btn btn-primary" onClick={() => sent.mutate(a.id)}>
          <MessageCircle size={18} /> WhatsApp
        </a>
        <button type="button" className="btn btn-secondary" onClick={() => sent.mutate(a.id)}>
          Mark sent
        </button>
        <button type="button" className="btn btn-secondary" aria-label={`Delete alert for ${a.crop}`} onClick={() => remove.mutate(a.id)}>
          <Trash2 size={18} />
        </button>
      </div>
    </li>
  )
}

export default function Prices() {
  usePageMeta({ title: 'Prices and alerts', noindex: true })
  const prices = useMarketPrices()
  const alerts = usePriceAlerts()
  const byCrop = new Map((prices.data ?? []).map((p) => [p.crop, p.price_kes]))
  const all = alerts.data?.alerts ?? []
  const waiting = all.filter((a) => a.status === 'triggered' && !a.notified_at)
  const active = all.filter((a) => a.status === 'active')

  return (
    <section className="container-page py-10">
      <Link to="/portal" className="inline-flex items-center gap-1 text-sm font-semibold text-olive-dark hover:underline">
        <ArrowLeft size={16} /> My batches
      </Link>
      <p className="eyebrow mt-4">Auxesis staff</p>
      <h1 className="mt-1 text-3xl font-extrabold md:text-4xl">Prices and alerts</h1>
      <p className="mt-1 text-sm text-bark-soft">
        Update a price when it changes. Visitors who asked to be told about that price are alerted automatically.
        {alerts.data && !alerts.data.smsConfigured && ' Text messages are not set up, so reached alerts wait below for you to send by WhatsApp.'}
      </p>

      <h2 className="mt-8 text-xl font-bold">Guide prices</h2>
      <ul className="mt-3 grid gap-3 lg:grid-cols-2">
        {cropNames.map((c) => (
          <PriceRow key={c} crop={c} current={byCrop.get(c)} />
        ))}
      </ul>

      <h2 className="mt-10 text-xl font-bold">Reached, waiting to be sent ({waiting.length})</h2>
      {alerts.isError ? (
        <p className="mt-3 text-sm text-red-700">We could not load the alerts. Please refresh.</p>
      ) : waiting.length === 0 ? (
        <p className="mt-3 text-sm text-bark-soft">Nothing waiting.</p>
      ) : (
        <ul className="mt-3 grid gap-3">
          {waiting.map((a) => (
            <WaitingAlert key={a.id} a={a} />
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-xl font-bold">Watching ({active.length})</h2>
      <p className="mt-1 text-sm text-bark-soft">Numbers are shown only to staff and deleted when an alert is cancelled or 30 days after it is sent.</p>
      {active.length > 0 && (
        <ul className="mt-3 divide-y rounded-xl border bg-card text-sm">
          {active.map((a) => (
            <li key={a.id} className="px-4 py-2">
              {a.crop} {a.direction} KSh {a.target_kes} · {a.phone}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
