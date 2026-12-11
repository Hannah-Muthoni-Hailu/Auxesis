import { ShieldCheck } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '@/auth/useAuth'
import { useDisableTwoFactor, useEnableTwoFactor, useRecoveryCodesLeft, useStartTwoFactor } from '@/hooks/useTwoFactor'
import { errorMessage } from '@/lib/errors'

function Qr({ uri }: { uri: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let live = true
    // Loaded only when someone turns codes on, so it never slows the rest of the site.
    void import('qrcode').then(({ default: QRCode }) => QRCode.toDataURL(uri, { margin: 1, width: 192 })).then((url) => live && setSrc(url)).catch(() => {})
    return () => {
      live = false
    }
  }, [uri])
  return src ? <img src={src} alt="QR code to scan with your authenticator app" width={192} height={192} className="rounded-lg border bg-white" /> : null
}

// Lets anyone signed in turn sign-in codes (an authenticator app) on or off for their own account.
export default function TwoFactor() {
  const { twoFactor, isStaff } = useAuth()
  const start = useStartTwoFactor()
  const enable = useEnableTwoFactor()
  const disable = useDisableTwoFactor()
  const left = useRecoveryCodesLeft(twoFactor)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [turningOff, setTurningOff] = useState(false)
  const [codesToSave, setCodesToSave] = useState<string[] | null>(null)

  const finishing = start.data && !codesToSave

  function onEnable(e: FormEvent) {
    e.preventDefault()
    enable.mutate(code, { onSuccess: (r) => { setCodesToSave(r.recoveryCodes); setCode(''); start.reset() } })
  }
  function onDisable(e: FormEvent) {
    e.preventDefault()
    disable.mutate({ password, code }, { onSuccess: () => { setTurningOff(false); setPassword(''); setCode(''); setCodesToSave(null) } })
  }

  if (codesToSave) {
    return (
      <div className="card max-w-md space-y-3 p-5" role="status">
        <h2 className="flex items-center gap-2 text-lg font-bold"><ShieldCheck size={20} /> Sign-in codes are on</h2>
        <p className="text-sm">
          Save these recovery codes somewhere safe, <strong>not only on this phone</strong>. Each works once if you lose your phone. They will not be shown again.
        </p>
        <ul className="grid grid-cols-2 gap-1 rounded-lg bg-cream-dark p-3 font-mono text-sm">
          {codesToSave.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <button type="button" className="btn btn-primary" onClick={() => setCodesToSave(null)}>I have saved them</button>
      </div>
    )
  }

  if (twoFactor) {
    return (
      <div className="card max-w-md space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold"><ShieldCheck size={20} /> Sign-in codes are on</h2>
        <p className="text-sm text-bark-soft">
          You enter a code from your authenticator app each time you sign in.
          {left.data && ` ${left.data.remaining} recovery code${left.data.remaining === 1 ? '' : 's'} left.`}
          {left.data && left.data.remaining <= 2 && ' Turn codes off and on again to get a new set.'}
        </p>
        {!turningOff ? (
          <button type="button" className="text-sm font-semibold text-olive-dark hover:underline" onClick={() => setTurningOff(true)}>Turn off sign-in codes</button>
        ) : (
          <form onSubmit={onDisable} className="space-y-3">
            <div>
              <label htmlFor="off-password" className="mb-1 block text-sm font-medium">Your password</label>
              <input id="off-password" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="off-code" className="mb-1 block text-sm font-medium">A current code (or a recovery code)</label>
              <input id="off-code" autoComplete="one-time-code" className="input font-mono" value={code} onChange={(e) => setCode(e.target.value)} required />
            </div>
            {disable.isError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{errorMessage(disable.error)}</p>}
            <div className="flex gap-2">
              <button type="submit" className="btn btn-primary" disabled={disable.isPending}>Turn off</button>
              <button type="button" className="btn btn-secondary" onClick={() => setTurningOff(false)}>Keep on</button>
            </div>
          </form>
        )}
      </div>
    )
  }

  if (finishing) {
    return (
      <form onSubmit={onEnable} className="card max-w-md space-y-3 p-5">
        <h2 className="text-lg font-bold">Turn on sign-in codes</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>Open an authenticator app (Google Authenticator, Microsoft Authenticator or Authy) and add an account.</li>
          <li>Scan this picture, or choose "enter a key" and type the key under it.</li>
          <li>Type the 6-digit code the app shows.</li>
        </ol>
        <Qr uri={start.data.uri} />
        <p className="break-all font-mono text-xs">Key: {start.data.secret}</p>
        <div>
          <label htmlFor="on-code" className="mb-1 block text-sm font-medium">6-digit code</label>
          <input id="on-code" inputMode="numeric" autoComplete="one-time-code" className="input font-mono" value={code} onChange={(e) => setCode(e.target.value)} required />
        </div>
        {enable.isError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{errorMessage(enable.error)}</p>}
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary" disabled={enable.isPending}>Turn on</button>
          <button type="button" className="btn btn-secondary" onClick={() => start.reset()}>Cancel</button>
        </div>
      </form>
    )
  }

  return (
    <div className="max-w-md space-y-1">
      <button type="button" className="text-sm font-semibold text-olive-dark hover:underline" disabled={start.isPending} onClick={() => start.mutate()}>
        Turn on sign-in codes{isStaff ? ' (recommended for staff)' : ''}
      </button>
      {start.isError && <p role="alert" className="text-sm text-red-700">{errorMessage(start.error)}</p>}
    </div>
  )
}
