import { Link, useSearchParams } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import { useCancelPriceAlert } from '@/hooks/usePrices'
import { useT } from '@/i18n'
import { errorMessage } from '@/lib/errors'
import { usePageMeta } from '@/lib/usePageMeta'

// Opened from the cancel link a visitor was given. A button (not the link itself) does the cancelling,
// so link previews and virus scanners cannot cancel an alert by accident.
export default function AlertCancel() {
  const t = useT()
  usePageMeta({ title: t('Cancel your price alert'), noindex: true })
  const token = useSearchParams()[0].get('token') ?? ''
  const cancel = useCancelPriceAlert()

  return (
    <>
      <PageHeader eyebrow={t('Price alerts')} title={t('Cancel your price alert')} />
      <section className="container-x max-w-xl pb-16">
        {!token ? (
          <p className="card p-6">{t('This link is missing its code. Open the full link we gave you.')}</p>
        ) : cancel.isSuccess ? (
          <p role="status" className="card p-6">{t('Your alert is cancelled. We have deleted it.')}</p>
        ) : (
          <div className="card space-y-4 p-6">
            <p>{t('Press the button to stop this alert. We will delete your phone number from it.')}</p>
            {cancel.isError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                {errorMessage(cancel.error)}
              </p>
            )}
            <button type="button" className="btn btn-primary" disabled={cancel.isPending} onClick={() => cancel.mutate(token)}>
              {t('Cancel alert')}
            </button>
          </div>
        )}
        <p className="mt-6 text-sm">
          <Link to="/tracker" className="font-semibold text-olive-dark hover:underline">
            {t('Back to the tracker')}
          </Link>
        </p>
      </section>
    </>
  )
}
