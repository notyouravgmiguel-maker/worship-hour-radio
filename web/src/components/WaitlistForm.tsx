import { useRef, useState, type FormEvent } from 'react'
import { joinWords, words } from '../content'
import { asset } from '../lib'

/** Talks to api/waitlist.php. Throws with a sentence for the visitor when it did not work. */
export async function waitlist(body: { email: string; leave_empty: string } | { confirm: string } | { leave: string }) {
  let answer
  try {
    const response = await fetch(asset('api/waitlist.php'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    answer = await response.json()
  } catch {
    throw new Error('It did not work. Check your connection and try again.')
  }
  if (answer.ok !== true) throw new Error(answer.error)
}

/** On amber, on the home page and on the waitlist page. onTune hears how far along the email is, from 0 to 1. */
export function WaitlistForm({ onTune }: { onTune?: (part: number) => void }) {
  const [state, setState] = useState<'open' | 'sending' | 'sent'>('open')
  const [error, setError] = useState('')
  const thanks = useRef<HTMLParagraphElement>(null)

  async function join(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state === 'sending') return
    const form = new FormData(e.currentTarget)
    setState('sending')
    setError('')
    try {
      await waitlist({ email: String(form.get('email')), leave_empty: String(form.get('leave_empty')) })
      setState('sent')
      requestAnimationFrame(() => thanks.current?.focus())
    } catch (problem) {
      setError((problem as Error).message)
      setState('open')
    }
  }

  if (state === 'sent') {
    return (
      <div>
        <p ref={thanks} tabIndex={-1} className="font-display text-2xl font-bold outline-none">{words('waitlist.thanks')}</p>
        <p className="mt-2 text-pretty">{words('waitlist.after')}</p>
      </div>
    )
  }

  return (
    <form onSubmit={join}>
      <label htmlFor="waitlist-email" className="font-semibold">Your email</label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <input
          id="waitlist-email"
          name="email"
          type="email"
          required
          maxLength={190}
          autoComplete="email"
          onChange={(e) => onTune?.(e.target.value && e.target.validity.valid ? 1 : Math.min(0.85, e.target.value.length / 25))}
          aria-describedby="waitlist-error"
          className="min-h-12 w-full min-w-0 rounded-full border border-ink bg-white px-5 text-base text-ink"
        />
        <button type="submit" aria-disabled={state === 'sending'} className="pill shrink-0 bg-ink text-white hover:bg-white hover:text-ink aria-disabled:opacity-60">
          {state === 'sending' ? 'Joining…' : joinWords('button')}
        </button>
      </div>
      {/* People never see this. Spam programs fill it in. */}
      <div className="hidden" aria-hidden>
        <input name="leave_empty" tabIndex={-1} autoComplete="off" />
      </div>
      <p id="waitlist-error" role="alert" className="mt-3 font-semibold empty:hidden">{error}</p>
    </form>
  )
}
