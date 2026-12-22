import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { asset } from '../lib'

type Field = { name: string; label: string; hint?: string; required?: boolean; long?: boolean; autoComplete?: string }

const contact = 'Phone, WhatsApp or email'

// The field names must match public/forms/submit.php
const forms = {
  testimony: {
    title: 'Share your testimony',
    intro: 'Tell us what God has done for you. Write it the way you would say it.',
    fields: [
      { name: 'message', label: 'Your testimony', required: true, long: true },
      { name: 'name', label: 'Your name', hint: 'Leave this empty if you would rather not say.', autoComplete: 'name' },
      { name: 'contact', label: contact, hint: 'Only if we may contact you about it.' },
    ],
    onAir: 'You may read my testimony on air.',
    button: 'Send my testimony',
    thanks: 'Thank you for telling us',
    after: 'Your testimony has reached us.',
  },
  prayer: {
    title: 'Ask for prayer',
    intro: 'Tell us what you would like prayer for. A few words are enough.',
    fields: [
      { name: 'message', label: 'What should we pray about?', required: true, long: true },
      { name: 'name', label: 'Your name', hint: 'Leave this empty if you would rather not say.', autoComplete: 'name' },
      { name: 'contact', label: contact, hint: 'Only if you would like us to reply.' },
    ],
    onAir: 'You may mention my request on air.',
    button: 'Send my request',
    thanks: 'Your request has reached us',
    after: 'Thank you for trusting us with it.',
  },
  journey: {
    title: 'Be on The Journey',
    intro: 'For gospel song ministers in Ondo State. Tell us who you are and which song has a story.',
    fields: [
      { name: 'name', label: 'Your name', hint: 'The name you minister under is fine.', required: true, autoComplete: 'name' },
      { name: 'town', label: 'Your town or city in Ondo State', required: true, autoComplete: 'address-level2' },
      { name: 'contact', label: contact, hint: 'So we can reply to you.', required: true },
      { name: 'song', label: 'Song title', required: true },
      { name: 'link', label: 'Link to your music', hint: 'YouTube, Audiomack, Spotify or anywhere else. Leave it empty if you do not have one.' },
      { name: 'message', label: 'The story behind the song', hint: 'A short version is fine.', long: true },
    ],
    onAir: undefined,
    button: 'Send my details',
    thanks: 'Thank you, we have your details',
    after: 'We will use the contact you gave us to reply.',
  },
} satisfies Record<string, { title: string; intro: string; fields: Field[]; onAir?: string; button: string; thanks: string; after: string }>

export function FormPage({ kind }: { kind: keyof typeof forms }) {
  const form = forms[kind]
  const [state, setState] = useState<'open' | 'sending' | 'sent'>('open')
  const [error, setError] = useState('')
  const thanks = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    document.title = `${form.title} | Worship Hour Radio`
  }, [form])
  useEffect(() => {
    if (state !== 'sent') return
    thanks.current?.focus()
    scrollTo(0, 0)
  }, [state])

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state === 'sending') return
    const body = new FormData(e.currentTarget)
    setState('sending')
    setError('')
    try {
      const response = await fetch(asset('forms/submit.php'), { method: 'POST', body })
      // Anything that is not our script's own answer means it was not saved
      const answer = await response.json()
      if (answer.ok !== true) throw new Error(answer.error, { cause: 'server' })
      setState('sent')
    } catch (problem) {
      setError(problem instanceof Error && problem.cause === 'server' && problem.message ? problem.message : 'It did not send. Check your connection and try again.')
      setState('open')
    }
  }

  if (state === 'sent') {
    return (
      <div className="wrap min-h-[80svh] pt-32 pb-20 sm:pt-40">
        <h1 ref={thanks} tabIndex={-1} className="max-w-2xl text-4xl leading-[1.05] outline-none sm:text-6xl">{form.thanks}</h1>
        <p className="mt-5 text-lg text-slate">{form.after}</p>
        <Link to="/episodes/" className="pill mt-8 bg-amber text-ink hover:bg-fg hover:text-page">Listen to an episode</Link>
      </div>
    )
  }

  return (
    <div className="wrap grid gap-10 pt-32 pb-20 sm:pt-40 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:gap-16">
      <div>
        <h1 className="text-4xl leading-[1.05] sm:text-6xl">{form.title}</h1>
        <p className="mt-5 max-w-md text-lg text-pretty text-slate">{form.intro}</p>
      </div>
      <form onSubmit={send} className="grid gap-6">
        {form.fields.map((field: Field) => {
          const shared = {
            name: field.name,
            required: field.required,
            'aria-describedby': field.hint && `${field.name}-hint`,
            className: 'field',
          }
          return (
            <div key={field.name}>
              <label>
                <span className="font-semibold">{field.label}</span>
                {!field.required && <span className="text-slate"> (optional)</span>}
                {field.long ? <textarea {...shared} rows={6} maxLength={5000} /> : <input {...shared} maxLength={200} autoComplete={field.autoComplete} />}
              </label>
              {field.hint && <p id={`${field.name}-hint`} className="mt-1.5 text-slate">{field.hint}</p>}
            </div>
          )
        })}
        {form.onAir && (
          <label className="flex cursor-pointer items-start gap-3 py-1">
            <input type="checkbox" name="on_air" value="yes" className="mt-0.5 size-5 shrink-0 accent-fg" />
            <span>{form.onAir}</span>
          </label>
        )}
        {/* People never see this. Spam programs fill it in. */}
        <div className="hidden" aria-hidden>
          <input name="leave_empty" tabIndex={-1} autoComplete="off" />
        </div>
        <input type="hidden" name="form" value={kind} />
        <div>
          <p role="alert" className={error ? 'mb-4 rounded-xl border-2 border-fg bg-card p-4 font-semibold' : ''}>{error && `${error} What you wrote is still here.`}</p>
          <button type="submit" aria-disabled={state === 'sending'} className="pill bg-amber px-8 text-lg text-ink hover:bg-fg hover:text-page aria-disabled:opacity-60">
            {state === 'sending' ? 'Sending…' : form.button}
          </button>
          <p className="mt-4 text-pretty text-slate">Only the Worship Hour Radio team sees what you send. {form.onAir && 'Nothing goes on air unless you tick the box.'}</p>
        </div>
      </form>
    </div>
  )
}
