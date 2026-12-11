import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth'
import { usePageMeta } from '@/lib/usePageMeta'

export default function Auth() {
  usePageMeta({ title: 'Sign in', noindex: true })
  const { user, loading, signIn, signInWithCode } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/portal'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Set once the password is right and the account asks for a code from the authenticator app.
  const [challenge, setChallenge] = useState<string | null>(null)
  const [code, setCode] = useState('')

  if (!loading && user) return <Navigate to={from} replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    if (challenge) {
      const problem = await signInWithCode(challenge, code)
      setBusy(false)
      if (problem) {
        setError(problem)
        // Five wrong tries (or waiting too long) ends the attempt: go back to the password.
        if (/enter your password again/i.test(problem)) {
          setChallenge(null)
          setPassword('')
        }
        setCode('')
      } else navigate(from, { replace: true })
      return
    }
    const result = await signIn(email, password)
    setBusy(false)
    if ('error' in result) setError(result.error)
    else if ('challenge' in result) {
      setChallenge(result.challenge)
      setPassword('')
    } else navigate(from, { replace: true })
  }

  return (
    <section className="container-page py-14">
      <div className="mx-auto max-w-md">
        <p className="eyebrow">Farmers &amp; Auxesis staff</p>
        <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">Sign in</h1>
        <p className="mt-3 text-bark-soft">
          Update your batches as your crop moves from planting to market. Anyone can view the
          public tracker without signing in.
        </p>

        <form onSubmit={onSubmit} className="card mt-6 space-y-4 p-6" noValidate>
          {challenge ? (
            <div>
              <label htmlFor="code" className="mb-1 block text-sm font-medium">
                Sign-in code
              </label>
              <input
                id="code"
                inputMode="text"
                autoComplete="one-time-code"
                autoFocus
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="input font-mono tracking-widest"
              />
              <p className="mt-1 text-xs text-bark-soft">
                Open your authenticator app and type the 6-digit code for Auxesis. Lost your phone? Type one of your recovery codes instead.
              </p>
            </div>
          ) : (
            <>
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
            />
          </div>
            </>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? 'Signing in…' : challenge ? 'Confirm code' : 'Sign in'}
          </button>
          {challenge && (
            <button
              type="button"
              className="w-full text-sm font-semibold text-olive-dark hover:underline"
              onClick={() => {
                setChallenge(null)
                setCode('')
                setError(null)
              }}
            >
              Back to password
            </button>
          )}
        </form>

        <p className="mt-5 text-sm text-bark-soft">
          Accounts are created by Auxesis. If you need access or forgot your password,{' '}
          <Link to="/contact" className="font-semibold text-olive-dark hover:underline">
            contact us
          </Link>
          .
        </p>
      </div>
    </section>
  )
}
