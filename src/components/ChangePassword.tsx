import { useState, type FormEvent } from 'react'
import { useChangePassword } from '@/hooks/useAccounts'
import { errorMessage } from '@/lib/errors'

// Lets anyone signed in change their own password. Staff set temporary ones for people who forgot theirs.
export default function ChangePassword() {
  const change = useChangePassword()
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [mismatch, setMismatch] = useState(false)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setMismatch(next !== again)
    if (next !== again) return
    change.mutate(
      { currentPassword: current, newPassword: next },
      {
        onSuccess: () => {
          setCurrent('')
          setNext('')
          setAgain('')
        },
      },
    )
  }

  if (!open) {
    return (
      <button type="button" className="text-sm font-semibold text-olive-dark hover:underline" onClick={() => setOpen(true)}>
        Change my password
      </button>
    )
  }

  return (
    <form onSubmit={onSubmit} className="card max-w-md space-y-3 p-5">
      <h2 className="text-lg font-bold">Change my password</h2>
      <div>
        <label htmlFor="pw-current" className="mb-1 block text-sm font-medium">Current password</label>
        <input id="pw-current" type="password" autoComplete="current-password" className="input" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      </div>
      <div>
        <label htmlFor="pw-new" className="mb-1 block text-sm font-medium">New password (at least 10 characters)</label>
        <input id="pw-new" type="password" autoComplete="new-password" className="input" value={next} onChange={(e) => setNext(e.target.value)} minLength={10} required />
      </div>
      <div>
        <label htmlFor="pw-again" className="mb-1 block text-sm font-medium">New password again</label>
        <input id="pw-again" type="password" autoComplete="new-password" className="input" value={again} onChange={(e) => setAgain(e.target.value)} required />
      </div>
      {mismatch && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">The two new passwords are not the same.</p>}
      {change.isError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{errorMessage(change.error)}</p>}
      {change.isSuccess && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Password changed. Other devices were signed out.</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={change.isPending}>
          {change.isPending ? 'Saving…' : 'Change password'}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
    </form>
  )
}
