import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { site, whatsappLink } from '@/config/site'
import HumanCheck from '@/components/HumanCheck'
import PageHeader from '@/components/PageHeader'
import { useSubmitEnquiry } from '@/hooks/useEnquiries'
import { useSubmitRegistration } from '@/hooks/useFarmerRegistrations'
import { useT } from '@/i18n'
import { enquirySchema, type EnquiryPayload } from '@/lib/enquiry'
import { registrationSchema, type RegistrationPayload } from '@/lib/farmerRegistration'
import { usePageMeta } from '@/lib/usePageMeta'

const THANKS = "Thanks — we'll be in touch on WhatsApp."

// The two forms. The tab in the URL hash (#buyers or #farmers) decides which one is shown,
// so links such as /work-with-us#farmers open the right form.
const TABS = [
  { id: 'buyers', label: 'Buyers' },
  { id: 'farmers', label: 'Farmers' },
] as const
type TabId = (typeof TABS)[number]['id']

const tabFromHash = (hash: string): TabId => (hash === '#farmers' ? 'farmers' : 'buyers')

interface FormProps {
  eyebrow: string
  title: string
  text: string
  fields: [string, string, string]
  /** Returns an error message, or null and the save is started. */
  onSend: (values: [string, string, string], done: () => void, fail: () => void) => string | null
}

// One card with three plain fields and a Send button, as on the client's design.
function WorkForm({ eyebrow, title, text, fields, onSend }: FormProps) {
  const t = useT()
  const [values, setValues] = useState<[string, string, string]>(['', '', ''])
  const [website, setWebsite] = useState('') // Honeypot: real visitors never see this.
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  const [problem, setProblem] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    // A filled honeypot means a bot: pretend it worked and save nothing.
    if (website.trim() !== '') {
      setStatus('sent')
      return
    }
    const trimmed = values.map((v) => v.trim()) as [string, string, string]
    const error = onSend(trimmed, () => setStatus('sent'), () => setStatus('failed'))
    setProblem(error)
    if (!error) setStatus('sending')
  }

  return (
    <form onSubmit={submit} className="card p-7" noValidate>
      <p className="eyebrow">{t(eyebrow)}</p>
      <h2 className="mt-2 text-3xl">{t(title)}</h2>
      <p className="mt-3 text-muted-foreground">{t(text)}</p>
      <div className="mt-5 space-y-3">
        {fields.map((label, i) => (
          <input
            key={label}
            required
            aria-label={t(label)}
            placeholder={t(label)}
            value={values[i]}
            onChange={(e) => {
              const next = [...values] as [string, string, string]
              next[i] = e.target.value
              setValues(next)
            }}
            className="input"
          />
        ))}
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor={`${eyebrow}-website`}>{t('Leave this empty')}</label>
        <input id={`${eyebrow}-website`} tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      <div className="mt-4">
        <HumanCheck />
      </div>
      <button
        disabled={status === 'sending'}
        className="btn btn-primary mt-5"
      >
        {t('Send')}
      </button>
      <div role={status === 'failed' || problem ? 'alert' : 'status'}>
        {problem ? (
          <p className="mt-3 text-sm text-red-700">{t(problem)}</p>
        ) : status === 'sent' ? (
          <p className="mt-3 text-sm">{t(THANKS)}</p>
        ) : status === 'failed' ? (
          <p className="mt-3 text-sm text-red-700">{t('We could not send that. Please try again, or message us on WhatsApp.')}</p>
        ) : null}
      </div>
    </form>
  )
}

export default function WorkWithUs() {
  const t = useT()
  usePageMeta({
    title: t('Work with us'),
    description: t('Buyers source graded produce with batch records. Farmers sell with clear grades, clear fees and prompt payment.'),
  })
  const enquiry = useSubmitEnquiry()
  const registration = useSubmitRegistration()
  const { hash } = useLocation()
  const navigate = useNavigate()
  const active = tabFromHash(hash)

  // Changing tab updates the URL hash (replacing the current entry), so the choice can be shared.
  const selectTab = (id: TabId) => navigate({ hash: id === 'farmers' ? '#farmers' : '' }, { replace: true })

  // Arrow keys move between tabs, as the tab pattern expects.
  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const next = TABS[(index + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]
    selectTab(next.id)
    document.getElementById(`tab-${next.id}`)?.focus()
  }

  const sendBuyer: FormProps['onSend'] = ([business, crops, phone], done, fail) => {
    if (!business || !crops || !phone) return 'Please fill in all three fields.'
    const parsed = enquirySchema.shape.phone.safeParse(phone)
    if (!parsed.success) return parsed.error.issues[0].message
    const payload: EnquiryPayload = {
      name: business.slice(0, 120),
      phone,
      email: null,
      crop: null,
      quantity: null,
      delivery_point: null,
      message: `Crops & weekly volume: ${crops}`.slice(0, 2000),
    }
    enquiry.mutate(payload, { onSuccess: done, onError: fail })
    return null
  }

  // "County & crop" is one box on this design: the first part before a comma is read as the county.
  const sendFarmer: FormProps['onSend'] = ([name, countyAndCrop, phone], done, fail) => {
    if (!name || !countyAndCrop || !phone) return 'Please fill in all three fields.'
    const parsed = registrationSchema.shape.phone.safeParse(phone)
    if (!parsed.success) return parsed.error.issues[0].message
    const [first, ...rest] = countyAndCrop.split(',')
    const hasSplit = rest.length > 0 && first.trim() !== ''
    const payload: RegistrationPayload = {
      name: name.slice(0, 120),
      phone,
      county: (hasSplit ? first.trim() : 'See crops').slice(0, 80),
      crops: countyAndCrop.slice(0, 200),
      volume: null,
      message: null,
    }
    registration.mutate(payload, { onSuccess: done, onError: fail })
    return null
  }

  return (
    <>
      <PageHeader eyebrow={t('Work with us')} title={t('Buyers and farmers, one market link')} image={{ src: '/images/farm/red-capsicum-crates.jpg', alt: t('Red capsicum packed in crates') }} />
      <section className="container-x grid items-start gap-x-8 gap-y-6 pt-12 lg:grid-cols-[1fr_20rem]">
        <div role="tablist" aria-label={t('Choose a form')} className="flex gap-2 lg:col-start-1">
          {TABS.map((tab, i) => {
            const selected = tab.id === active
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => selectTab(tab.id)}
                onKeyDown={(e) => onTabKeyDown(e, i)}
                className="chip px-5 py-2"
                data-active={selected}
              >
                {t(tab.label)}
              </button>
            )
          })}
        </div>

        {/* Both forms stay in the page, so typing in one survives switching tabs. Only the chosen one is shown. */}
        <div id="panel-buyers" role="tabpanel" aria-labelledby="tab-buyers" hidden={active !== 'buyers'} className="lg:col-start-1 lg:row-start-2">
          <WorkForm
            eyebrow="For buyers"
            title="Request a supply quote"
            text="Hotels, supermarkets, exporters, processors and Marikiti traders. Steady volumes, graded to spec, with records for every batch."
            fields={['Your name', 'Crops & weekly volume', 'Phone or WhatsApp']}
            onSend={sendBuyer}
          />
        </div>
        <div id="panel-farmers" role="tabpanel" aria-labelledby="tab-farmers" hidden={active !== 'farmers'} className="lg:col-start-1 lg:row-start-2">
          <WorkForm
            eyebrow="For farmers"
            title="Register your farm"
            text="We buy what we grow ourselves, and link you to buyers for everything else. Fees are charged only when a sale is completed."
            fields={['Your name', 'County & crop', 'Phone or WhatsApp']}
            onSend={sendFarmer}
          />
        </div>
        <aside className="bg-primary p-6 text-white lg:col-start-2 lg:row-start-2">
          <h2 className="text-3xl">{t('Prefer to talk?')}</h2>
          <p className="mt-1">{t('We reply fastest on WhatsApp.')}</p>
          <div className="mt-4 flex flex-col gap-2">
            <a href={whatsappLink('Hello Auxesis, I would like to work with you.')} target="_blank" rel="noopener noreferrer" className="btn btn-light">
              {t('Chat on WhatsApp')}
            </a>
            <a href={`tel:+${site.whatsappNumber}`} className="btn btn-light">
              {t('Call {phone}', { phone: site.phone })}
            </a>
          </div>
        </aside>
      </section>
    </>
  )
}
