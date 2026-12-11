import { ArrowLeft, KeyRound, RefreshCw, ShieldOff, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth'
import { useAccounts, useCreateAccount, useDeleteAccount, useSetTemporaryPassword, type Account } from '@/hooks/useAccounts'
import { useResetTwoFactor } from '@/hooks/useTwoFactor'
import { useFarms } from '@/hooks/useFarms'
import { errorMessage } from '@/lib/errors'
import { generatePassword } from '@/lib/password'
import { usePageMeta } from '@/lib/usePageMeta'

// Shown once, right after an account is created or a password is reset, so staff can pass it on.
function Handover({ email, password, onClose }: { email: string; password: string; onClose: () => void }) {
  return (
    <div role="status" className="card border-olive space-y-2 p-5">
      <p className="font-semibold">Give these sign-in details to the person</p>
      <p className="text-sm">
        Email: <strong className="break-all">{email}</strong>
      </p>
      <p className="text-sm">
        Temporary password: <strong className="font-mono text-base">{password}</strong>
      </p>
      <p className="text-xs text-bark-soft">
        This password is shown only now and cannot be looked up later. If it is lost, set a new one.
        They can change it themselves after signing in.
      </p>
      <button type="button" className="btn btn-secondary" onClick={onClose}>
        Done
      </button>
    </div>
  )
}

function CreateAccountForm({ onCreated }: { onCreated: (email: string, password: string) => void }) {
  const farms = useFarms()
  const create = useCreateAccount()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState(() => generatePassword())
  const [farmId, setFarmId] = useState('')
  const [isStaff, setIsStaff] = useState(false)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const body = { email: email.trim(), password, isStaff, ...(farmId && !isStaff ? { farmId } : {}) }
    create.mutate(body, {
      onSuccess: () => {
        onCreated(body.email, password)
        setEmail('')
        setFarmId('')
        setIsStaff(false)
        setPassword(generatePassword())
      },
    })
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-4 p-5">
      <h2 className="text-lg font-bold">Create an account</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="acct-email" className="mb-1 block text-sm font-medium">Sign-in email</label>
          <input id="acct-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="acct-password" className="mb-1 block text-sm font-medium">Temporary password</label>
          <div className="flex gap-2">
            <input
              id="acct-password"
              className="input font-mono"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={10}
              required
            />
            <button type="button" className="btn btn-secondary shrink-0" onClick={() => setPassword(generatePassword())} aria-label="Suggest another password">
              <RefreshCw size={16} />
            </button>
          </div>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={isStaff} onChange={(e) => setIsStaff(e.target.checked)} />
        Auxesis staff (full access to every farm, batch and enquiry)
      </label>
      {!isStaff && (
        <div>
          <label htmlFor="acct-farm" className="mb-1 block text-sm font-medium">Farm (for farmers)</label>
          <select id="acct-farm" className="input" value={farmId} onChange={(e) => setFarmId(e.target.value)}>
            <option value="">Choose a farm (you can link one later)</option>
            {(farms.data ?? []).map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} · {f.county}
              </option>
            ))}
          </select>
        </div>
      )}
      {create.isError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {errorMessage(create.error)}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={create.isPending}>
        {create.isPending ? 'Creating…' : 'Create account'}
      </button>
    </form>
  )
}

function AccountRow({ account, farmNames, isMe, onReset }: { account: Account; farmNames: string[]; isMe: boolean; onReset: (email: string, password: string) => void }) {
  const setPassword = useSetTemporaryPassword()
  const remove = useDeleteAccount()
  const resetCodes = useResetTwoFactor()
  const error = setPassword.error ?? remove.error ?? resetCodes.error

  return (
    <li className="card space-y-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-all font-semibold">
            {account.email}
            {isMe && <span className="ml-2 text-xs font-normal text-bark-soft">(you)</span>}
          </p>
          <p className="text-sm text-bark-soft">
            {account.isStaff ? 'Auxesis staff' : farmNames.length > 0 ? `Farmer · ${farmNames.join(', ')}` : 'Farmer · not linked to a farm yet'}
            {account.twoFactor ? ' · sign-in codes on' : ' · no sign-in codes'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={setPassword.isPending}
            onClick={() => {
              if (!window.confirm(`Set a new temporary password for ${account.email}? They will be signed out everywhere.`)) return
              const password = generatePassword()
              setPassword.mutate({ id: account.id, password }, { onSuccess: () => onReset(account.email, password) })
            }}
          >
            <KeyRound size={16} /> New password
          </button>
          {!isMe && account.twoFactor && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={resetCodes.isPending}
              onClick={() => {
                if (!window.confirm(`Turn off sign-in codes for ${account.email}? Do this only if they lost their phone and recovery codes. They will be signed out everywhere.`)) return
                resetCodes.mutate(account.id)
              }}
            >
              <ShieldOff size={16} /> Reset codes
            </button>
          )}
          {!isMe && (
            <button
              type="button"
              className="btn border border-red-300 text-red-700 hover:bg-red-50"
              disabled={remove.isPending}
              onClick={() => {
                if (window.confirm(`Delete the account for ${account.email}? This cannot be undone.`)) remove.mutate(account.id)
              }}
            >
              <Trash2 size={16} /> Delete
            </button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {errorMessage(error)}
        </p>
      )}
    </li>
  )
}

export default function Accounts() {
  usePageMeta({ title: 'Accounts', noindex: true })
  const { user } = useAuth()
  const accounts = useAccounts()
  const farms = useFarms()
  const [handover, setHandover] = useState<{ email: string; password: string } | null>(null)

  const farmName = new Map((farms.data ?? []).map((f) => [f.id, f.name]))
  const show = (email: string, password: string) => setHandover({ email, password })

  return (
    <section className="container-page py-10">
      <Link to="/portal" className="inline-flex items-center gap-1.5 text-sm font-semibold text-olive-dark hover:underline">
        <ArrowLeft size={16} /> Back to batches
      </Link>
      <p className="eyebrow mt-4">Auxesis staff</p>
      <h1 className="mt-1 text-3xl font-extrabold md:text-4xl">Accounts</h1>
      <p className="mt-2 max-w-2xl text-sm text-bark-soft">
        Farmers and staff sign in with an email and password that you create here. There is no public sign-up
        and no email is sent: pass the temporary password on yourself, by phone or WhatsApp.
      </p>

      {handover && (
        <div className="mt-6">
          <Handover {...handover} onClose={() => setHandover(null)} />
        </div>
      )}

      <div className="mt-8">
        <CreateAccountForm onCreated={show} />
      </div>

      <div className="mt-8">
        {accounts.isPending ? (
          <p className="text-sm text-bark-soft">Loading accounts…</p>
        ) : accounts.isError ? (
          <p className="text-sm text-red-700">We could not load the accounts: {errorMessage(accounts.error)}</p>
        ) : (
          <ul className="space-y-3">
            {(accounts.data ?? []).map((a) => (
              <AccountRow
                key={a.id}
                account={a}
                farmNames={a.farmIds.map((id) => farmName.get(id) ?? 'Unknown farm')}
                isMe={a.id === user?.id}
                onReset={show}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
