import { Bell, BellRing } from 'lucide-react'
import { useState } from 'react'
import { words } from '../content'
import { canNotify, notified, notify } from '../push'

/** Notifications about new episodes and events, on this phone or computer. Nothing where the browser has none. */
export function NotifyButton({ className }: { className: string }) {
  const [on, setOn] = useState(() => notified('news'))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!canNotify() || words('feature.push') !== 'on') return null

  async function change() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await notify('news', !on)
      setOn(!on)
    } catch (problem) {
      setError((problem as Error).message)
    }
    setBusy(false)
  }
  const Icon = on ? BellRing : Bell
  return (
    <div>
      <button type="button" aria-pressed={on} aria-disabled={busy} onClick={change} className={className}>
        <Icon size={24} aria-hidden className="shrink-0" /> <span>{busy ? 'One moment…' : on ? 'You get notifications here. Turn them off' : 'Get a notification when something is new'}</span>
      </button>
      <p role="alert" className="mt-2 px-4 font-semibold empty:hidden">{error}</p>
    </div>
  )
}
