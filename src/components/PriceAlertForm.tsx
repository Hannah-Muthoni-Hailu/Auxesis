import { zodResolver } from '@hookform/resolvers/zod'
import { BellRing, CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import Field from '@/components/Field'
import HumanCheck from '@/components/HumanCheck'
import { cropNames } from '@/data/products'
import { useCreatePriceAlert, useMarketPrices } from '@/hooks/usePrices'
import { useT } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { priceAlertFormSchema, toAlertPayload, type PriceAlertFormValues, type PriceAlertPayload } from '@/lib/priceAlert'

// "Message me when this price goes above or below my target." One alert fires once.
export default function PriceAlertForm() {
  const t = useT()
  const prices = useMarketPrices()
  const create = useCreatePriceAlert()
  const [done, setDone] = useState<{ alert: PriceAlertPayload; link: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const published = cropNames.filter((c) => (prices.data ?? []).some((p) => p.crop === c))

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PriceAlertFormValues>({
    resolver: zodResolver(priceAlertFormSchema),
    defaultValues: { crop: '', direction: 'above', target: '', phone: '', website: '' },
  })

  const onSubmit = handleSubmit((values) => {
    const alert = toAlertPayload(values)
    // A filled honeypot means a bot: pretend it worked and save nothing.
    if (values.website.trim() !== '') {
      setDone({ alert, link: '' })
      return
    }
    create.mutate(alert, {
      onSuccess: ({ cancelToken }) =>
        setDone({ alert, link: `${window.location.origin}/alerts/cancel?token=${encodeURIComponent(cancelToken)}` }),
    })
  })

  if (prices.isSuccess && published.length === 0) {
    return (
      <div className="card p-6">
        <h3 className="text-xl font-bold">{t('Get a price alert')}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{t('Price alerts open once prices are published.')}</p>
      </div>
    )
  }

  if (done) {
    return (
      <div className="card p-6" role="status">
        <CheckCircle2 className="text-olive" size={32} aria-hidden />
        <h3 className="mt-3 text-xl font-bold">{t('Alert set')}</h3>
        <p className="mt-2 text-sm">
          {t(done.alert.direction === 'above' ? 'We will message {phone} when {crop} goes above KSh {price}.' : 'We will message {phone} when {crop} drops below KSh {price}.', {
            phone: done.alert.phone,
            crop: t(done.alert.crop),
            price: done.alert.target_kes,
          })}
        </p>
        {done.link && (
          <div className="mt-4">
            <p className="text-sm text-muted-foreground">{t('To cancel this alert, save this link:')}</p>
            <p className="mt-1 break-all rounded-lg bg-cream-dark px-3 py-2 text-xs">{done.link}</p>
            <button
              type="button"
              className="btn btn-secondary mt-2"
              onClick={() => {
                void navigator.clipboard?.writeText(done.link).then(() => setCopied(true))
              }}
            >
              {copied ? t('Copied') : t('Copy link')}
            </button>
          </div>
        )}
        <button
          type="button"
          className="btn btn-secondary mt-4"
          onClick={() => {
            reset()
            create.reset()
            setDone(null)
            setCopied(false)
          }}
        >
          {t('Set another alert')}
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-5 p-5 md:p-6" noValidate>
      <div>
        <h3 className="flex items-center gap-2 text-xl font-bold">
          <BellRing size={20} aria-hidden /> {t('Get a price alert')}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{t('Tell us a target price and we will message you when it is reached.')}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Produce" htmlFor="alert-crop" error={errors.crop}>
          <select id="alert-crop" className="input" {...register('crop')}>
            <option value="">{t('Choose a crop…')}</option>
            {published.map((c) => (
              <option key={c} value={c}>
                {t(c)}
              </option>
            ))}
          </select>
        </Field>

        <fieldset>
          <legend className="mb-1 block text-sm font-medium">{t('Tell me when the price')}</legend>
          <div className="flex gap-4 pt-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" value="above" {...register('direction')} /> {t('goes above')}
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" value="below" {...register('direction')} /> {t('drops below')}
            </label>
          </div>
        </fieldset>

        <Field label="Target price (KSh)" htmlFor="alert-target" error={errors.target}>
          <input id="alert-target" inputMode="numeric" className="input" {...register('target')} />
        </Field>

        <Field label="Your mobile number" htmlFor="alert-phone" error={errors.phone} hint="We only use it to send this alert.">
          <input id="alert-phone" type="tel" autoComplete="tel" inputMode="tel" className="input" {...register('phone')} />
        </Field>
      </div>

      {/* Honeypot: hidden from people, tempting to bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="alert-website">Website</label>
        <input id="alert-website" tabIndex={-1} autoComplete="off" {...register('website')} />
      </div>

      <p className="text-xs text-muted-foreground">
        {t('We will message this number once, when the price is reached. You can cancel any time with the link we give you.')}
      </p>

      {create.isError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {errorMessage(create.error)}
        </p>
      )}

      <HumanCheck />
      <button type="submit" className="btn btn-primary" disabled={create.isPending}>
        {create.isPending ? t('Setting…') : t('Set alert')}
      </button>
    </form>
  )
}
