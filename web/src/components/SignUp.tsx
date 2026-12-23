import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Event } from '../content'
import { asset } from '../lib'

// Only fetched by people who say they come
const AttendCard = lazy(() => import('./AttendCard'))

type Answer = { name: string; people: number; coming: number; event: string; date: string; place: string; open: number }

/** Talks to api/event.php. Throws with a sentence for the visitor when it did not work. */
async function send<T>(body: object): Promise<T> {
  let answer
  try {
    const response = await fetch(asset('api/event.php'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    answer = await response.json()
    if (response.ok) return answer
  } catch {
    throw new Error('It did not work. Check your connection and try again.')
  }
  throw new Error(answer.error)
}

const longDay = (date: string) => new Date(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

function Page({ title, date, place, children }: { title: string; date?: string; place?: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    document.title = `${title} | Worship Hour Radio`
    heading.current?.focus({ preventScroll: true })
    scrollTo(0, 0)
  }, [title])
  return (
    <div className="wrap grid min-h-[80svh] content-start gap-6 pt-20 pb-6 sm:gap-10 sm:pt-40 sm:pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:gap-16">
      <div>
        <h1 ref={heading} tabIndex={-1} className="text-3xl leading-[1.05] wrap-anywhere outline-none sm:text-6xl">{title}</h1>
        {date && <p className="mt-3 text-lg font-semibold sm:mt-5">{longDay(date)}</p>}
        {place && <p className="text-lg text-slate">{place}</p>}
      </div>
      <div>{children}</div>
    </div>
  )
}

function Choice({ coming, people, change }: { coming: boolean; people: number; change: (coming: boolean, people: number) => void }) {
  return (
    <>
      <fieldset>
        <legend className="font-semibold">Will you come?</legend>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {[true, false].map((yes) => (
            <label key={String(yes)} className="flex min-h-14 cursor-pointer items-center justify-center rounded-2xl border border-slate px-3 text-center font-semibold transition-colors has-checked:border-amber has-checked:bg-amber has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-(--focus)">
              <input type="radio" name="coming" checked={coming === yes} onChange={() => change(yes, people)} className="sr-only" />
              {yes ? 'Yes, I will come' : 'No, I cannot'}
            </label>
          ))}
        </div>
      </fieldset>
      {coming && (
        <label>
          <span className="font-semibold">How many of you, with yourself?</span>
          <select value={people} onChange={(e) => change(coming, Number(e.target.value))} className="field">
            {Array.from({ length: 20 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
      )}
    </>
  )
}

const alert = 'rounded-xl border-2 border-fg bg-card p-4 font-semibold empty:hidden'
const button = 'pill bg-amber px-8 text-lg text-ink hover:bg-fg hover:text-page aria-disabled:opacity-60'

export function SignUp({ event }: { event: Event }) {
  const [state, setState] = useState<'open' | 'sending' | 'sent'>('open')
  const [error, setError] = useState('')
  const [coming, setComing] = useState(true)
  const [people, setPeople] = useState(1)
  const [name, setName] = useState('')

  async function go(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state === 'sending') return
    setState('sending')
    setError('')
    const typed = Object.fromEntries(new FormData(e.currentTarget))
    try {
      await send({ ...typed, event: event.id, coming, people })
      setName(String(typed.name).trim())
      setState('sent')
    } catch (problem) {
      setError((problem as Error).message)
      setState('open')
    }
  }

  if (state === 'sent') {
    return (
      <Page title={coming ? 'We have your name' : 'Thank you for telling us'} date={event.date} place={event.place}>
        <p className="text-lg text-pretty">We are sending you an email about {event.name}. It has a button to change your answer. It can take a few minutes, and it may be in your spam folder.</p>
        <Link to="/events/" className={`${button} mt-6`}>See all events</Link>
        {coming && <Suspense><AttendCard name={name} event={event.name} when={longDay(event.date)} place={event.place ?? ''} /></Suspense>}
      </Page>
    )
  }
  return (
    <Page title={event.name} date={event.date} place={event.place}>
      <p className="mb-6 text-lg text-pretty">{event.text}</p>
      <form onSubmit={go} className="grid gap-6">
        <Choice coming={coming} people={people} change={(yes, n) => { setComing(yes); setPeople(n) }} />
        <label><span className="font-semibold">Your name</span><input name="name" required maxLength={100} autoComplete="name" className="field" /></label>
        <label><span className="font-semibold">Your email</span><input name="email" type="email" required maxLength={190} autoComplete="email" className="field" /></label>
        <label><span className="font-semibold">Phone or WhatsApp</span><span className="text-slate"> (optional)</span><input name="phone" type="tel" maxLength={40} autoComplete="tel" className="field" /></label>
        {/* People never see this. Spam programs fill it in. */}
        <div className="hidden" aria-hidden><input name="leave_empty" tabIndex={-1} autoComplete="off" /></div>
        <p role="alert" className={alert}>{error}</p>
        <div>
          <button type="submit" aria-disabled={state === 'sending'} className={button}>{state === 'sending' ? 'Sending…' : 'Send my answer'}</button>
          <p className="mt-4 text-pretty text-slate">Only the Worship Hour Radio team sees this. We use it for this event only.</p>
        </div>
      </form>
    </Page>
  )
}

/** Where the button in the email leads */
export function MyAnswer({ token }: { token: string }) {
  const [answer, setAnswer] = useState<Answer>()
  const [state, setState] = useState<'open' | 'busy' | 'saved'>('busy')
  const [error, setError] = useState('')

  function ask(body: object, then: 'open' | 'saved') {
    setState('busy')
    setError('')
    send<Answer>({ token, ...body }).then(
      (fresh) => {
        setAnswer(fresh)
        setState(then)
      },
      (problem: Error) => {
        setError(problem.message)
        setState('open')
      },
    )
  }
  useEffect(() => ask({}, 'open'), [token])

  if (!answer) return <Page title={error ? 'That did not work' : 'One moment…'}><p role="alert" className={alert}>{error}</p></Page>
  return (
    <Page title={answer.event} date={answer.date} place={answer.place}>
      {answer.open ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (state !== 'busy') ask({ coming: Boolean(answer.coming), people: answer.people }, 'saved')
          }}
          className="grid gap-6"
        >
          <p className="text-lg">Hello {answer.name}. You can change your answer here.</p>
          <Choice
            coming={Boolean(answer.coming)}
            people={answer.people}
            change={(yes, people) => {
              setAnswer({ ...answer, coming: Number(yes), people })
              setState('open')
            }}
          />
          <p role="alert" className={alert}>{error}</p>
          <p role="status" className="font-semibold empty:hidden">{state === 'saved' && 'Saved. Thank you for telling us.'}</p>
          <div><button type="submit" aria-disabled={state === 'busy'} className={button}>{state === 'busy' ? 'One moment…' : 'Save my answer'}</button></div>
        </form>
      ) : <p className="text-lg">This event is over. Thank you, {answer.name}.</p>}
    </Page>
  )
}
