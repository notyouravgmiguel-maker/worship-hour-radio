import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { call, niceDate, useLoad } from './api'
import { ask, say } from './ask'
import { SaveBar, useKeepSafe } from './Edit'
import { section } from './sections'
import { Top, Waiting } from './Shell'

type Lately = { kind: string; subject: string; address: string; count: number; sent: number; lost: number; error: string; at: string }
type State = { senders: string[]; ran: number | null; waitlist: number; lately: Lately[] }

const buttons = [['', 'No button'], ['episodes', 'Listen now'], ['events', 'See the events'], ['join', 'Add my email']] as const

const people = (n: number) => (n === 1 ? '1 person' : `${n} people`)
function news({ count, sent, lost, error }: Lately) {
  if (sent === count) return { text: 'Sent', good: true }
  if (lost > 0) return { text: count === 1 ? 'Did not arrive' : `${lost} did not arrive` }
  return { text: error ? 'Trying again' : count === 1 ? 'Waiting' : `${sent} of ${count} sent` }
}

/** An email to anyone, in the look of the station. The cron job sends it */
export function Write() {
  const { state } = useLocation()
  const start = { to: '', subject: '', body: '', button: '', everyone: false, ...state }
  const { data, error: missing, reload } = useLoad(() => call<State>('email.php'))
  const [everyone, setEveryone] = useState<boolean>(start.everyone)
  const [to, setTo] = useState<string>(start.to)
  const [subject, setSubject] = useState<string>(start.subject)
  const [body, setBody] = useState<string>(start.body)
  const [button, setButton] = useState<string>(start.button)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useKeepSafe(subject !== start.subject || body !== start.body || to !== start.to)
  // Until everything is out, so "Waiting" turns into "Sent" by itself
  const waiting = data?.lately.some((mail) => mail.sent + mail.lost < mail.count)
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => document.hidden || reload(), 10000)
    return () => clearInterval(timer)
  }, [waiting, reload])
  const area = section('write')
  if (!data) return <><Top of={area} /><Waiting error={missing} retry={reload} /></>

  async function send(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    const list = to.split(/[\s,;]+/).filter(Boolean)
    const count = everyone ? data!.waitlist : list.length
    if (count > 1 && !(await ask({ title: `Send this to ${people(count)}?`, text: 'You cannot take an email back.', yes: 'Send it', no: 'Not yet' }))) return
    setBusy(true)
    setError('')
    try {
      const { count: queued } = await call<{ count: number }>('email.php', { write: { everyone, to: list, subject, body, button } })
      say(`On its way to ${people(queued)}`)
      setTo('')
      setSubject('')
      setBody('')
      setButton('')
      reload()
    } catch (problem) {
      setError((problem as Error).message)
    }
    setBusy(false)
  }

  const ready = data.senders.length > 0
  const running = data.ran !== null && data.ran < 900
  return (
    <>
      <Top of={area} />
      {(!ready || !running) && (
        <div role="alert" className="mt-6 rounded-3xl border-2 border-fg p-5">
          <p className="text-lg font-semibold">{ready ? 'Emails do not send by themselves yet, so yours will wait.' : 'First choose who sends your emails.'}</p>
          <Link to="/email" className="pill mt-3 border border-slate hover:bg-tint">Set up email</Link>
        </div>
      )}
      <form onSubmit={send} className="mt-8">
        <div className="grid gap-6">
          <fieldset>
            <legend className="text-lg font-bold">Who is it for?</legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {[false, true].map((all) => (
                <label key={String(all)} className="cursor-pointer rounded-2xl border-2 border-line p-4 text-lg font-bold transition-colors hover:bg-tint has-checked:border-amber has-checked:bg-amber has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-(--focus)">
                  <input type="radio" name="who" checked={everyone === all} onChange={() => setEveryone(all)} className="sr-only" />
                  {all ? `Everyone on your list (${data.waitlist})` : 'People I choose'}
                </label>
              ))}
            </div>
          </fieldset>
          {!everyone && (
            <div>
              <label htmlFor="to" className="text-lg font-bold">Their email address</label>
              <p id="to-hint" className="text-slate">More than one? Put a comma between them, 50 at most. They cannot see each other. Only write to people who know you, or your emails may go to spam.</p>
              <textarea id="to" aria-describedby="to-hint" required rows={2} inputMode="email" autoCapitalize="none" autoComplete="off" spellCheck={false} value={to} onChange={(e) => setTo(e.target.value)} className="field" />
            </div>
          )}
          <div>
            <label htmlFor="subject" className="text-lg font-bold">What is it about?</label>
            <input id="subject" required maxLength={150} autoComplete="off" value={subject} onChange={(e) => setSubject(e.target.value)} className="field" />
          </div>
          <div>
            <label htmlFor="body" className="text-lg font-bold">Your message</label>
            <p id="body-hint" className="text-slate">The station’s name goes on top, and your social links at the bottom. When people answer, it goes to the email address in Our station.</p>
            <textarea id="body" aria-describedby="body-hint" required maxLength={10000} rows={9} value={body} onChange={(e) => setBody(e.target.value)} className="field" />
          </div>
          <div>
            <label htmlFor="button" className="text-lg font-bold">A button at the end</label>
            <p id="button-hint" className="text-slate">It opens that page of your site. A picture of the station comes on top of the email too.</p>
            <select id="button" aria-describedby="button-hint" value={button} onChange={(e) => setButton(e.target.value)} className="field">
              {buttons.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </div>
        </div>
        <SaveBar error={error} busy={busy} text={['Send', 'Sending…']} />
      </form>

      {data.lately.length > 0 && (
        <section className="mt-10">
          <h2 className="text-2xl">What went out lately</h2>
          <ul className="mt-3 divide-y divide-line">
            {data.lately.map((mail) => {
              const { text, good } = news(mail)
              return (
                <li key={`${mail.kind} ${mail.at} ${mail.subject}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="text-lg font-semibold wrap-anywhere">{mail.subject}</p>
                    <p className="wrap-anywhere text-slate">{mail.count === 1 ? mail.address : people(mail.count)} • {niceDate(mail.at)}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 font-semibold ${good ? 'bg-[#15803d] text-white' : 'border border-slate'}`}>{text}</span>
                  {!good && mail.error && <p className="basis-full wrap-anywhere text-slate">The mail service said: {mail.error}</p>}
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}
