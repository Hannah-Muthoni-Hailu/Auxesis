import { useEffect, useRef } from 'react'
import { onHumanCheckReset, setHumanToken, turnstileSiteKey } from '@/lib/humanCheck'

interface TurnstileApi {
  render: (el: HTMLElement, options: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}
declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let scriptPromise: Promise<void> | null = null
function loadScript(): Promise<void> {
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      scriptPromise = null
      reject(new Error('Turnstile failed to load'))
    }
    document.head.appendChild(s)
  })
  return scriptPromise
}

// Cloudflare's "are you a person" check, shown inside a form. Renders nothing when Turnstile is not set up.
export default function HumanCheck() {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!turnstileSiteKey || !box.current) return
    let widgetId: string | undefined
    let stopped = false
    const el = box.current

    loadScript()
      .then(() => {
        if (stopped || !window.turnstile) return
        widgetId = window.turnstile.render(el, {
          sitekey: turnstileSiteKey,
          callback: (t: string) => setHumanToken(t),
          'expired-callback': () => setHumanToken(''),
          'error-callback': () => setHumanToken(''),
        })
      })
      .catch(() => setHumanToken(''))

    const stopListening = onHumanCheckReset(() => {
      setHumanToken('')
      if (widgetId) window.turnstile?.reset(widgetId)
    })

    return () => {
      stopped = true
      stopListening()
      setHumanToken('')
      if (widgetId) window.turnstile?.remove(widgetId)
    }
  }, [])

  if (!turnstileSiteKey) return null
  return <div ref={box} className="min-h-[65px]" />
}
