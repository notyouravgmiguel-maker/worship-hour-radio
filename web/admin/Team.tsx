import { Copy, KeyRound, Trash2, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { call, useLoad } from './api'
import { ask, say } from './ask'
import { copy } from './Podcast'
import { section } from './sections'
import { Top, Waiting } from './Shell'

type Person = { id: number; email: string; joined: boolean; me: boolean }
type Answer = { admins: Person[]; link?: string; email?: string; emailed?: boolean }

/** Who can sign in here */
export function Team() {
  const { data, setData, error: missing, reload } = useLoad(() => call<Answer>('team.php'))
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function send(body: object, note: string) {
    if (busy) return false
    setBusy(true)
    setError('')
    let good = false
    try {
      setData(await call<Answer>('team.php', body))
      say(note)
      good = true
    } catch (problem) {
      setError((problem as Error).message)
    }
    setBusy(false)
    return good
  }
  async function invite(e: FormEvent) {
    e.preventDefault()
    if (await send({ email }, 'Added')) setEmail('')
  }
  async function takeOff(person: Person) {
    if (await ask({ title: `Take ${person.email} off the team?`, text: 'They are signed out at once and cannot come back in.', yes: 'Take off', no: 'Keep' })) send({ id: person.id, delete: true }, 'Taken off')
  }

  return (
    <>
      <Top of={section('team')} />
      <form onSubmit={invite} className="mt-8 rounded-3xl bg-tint p-5 sm:p-7">
        <label htmlFor="new-admin" className="text-xl font-bold">Who do you want to add?</label>
        <p id="new-admin-hint" className="text-slate">They can do everything you can do here, also take people off. Only add someone you trust.</p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <input id="new-admin" type="email" required maxLength={190} autoComplete="off" placeholder="Their email" aria-describedby="new-admin-hint" value={email} onChange={(e) => setEmail(e.target.value)} className="field mt-0" />
          <button type="submit" aria-disabled={busy} className="pill shrink-0 bg-amber text-ink aria-disabled:opacity-60"><UserPlus size={20} aria-hidden /> Add them</button>
        </div>
        <p role="alert" className="mt-3 font-semibold empty:hidden">{error}</p>
      </form>
      <div role="status">
        {data?.link && (
          <section className="mt-4 rounded-3xl bg-ink p-5 text-white sm:p-7">
            <h2 className="text-2xl">A link for {data.email}</h2>
            <p className="mt-1 text-white/80">{data.emailed ? 'We are emailing it to them. You can also send it yourself.' : 'Email is not set up yet, so send it to them yourself.'} It works once, for seven days. Whoever has it can come in, so send it to nobody else.</p>
            <p className="mt-3 font-semibold wrap-anywhere text-amber select-all">{data.link}</p>
            <button type="button" onClick={() => copy(data.link!)} className="pill mt-4 bg-white text-ink"><Copy size={18} aria-hidden /> Copy the link</button>
          </section>
        )}
      </div>
      {!data ? <Waiting error={missing} retry={reload} /> : (
        <ul className="mt-6 divide-y divide-line">
          {data.admins.map((person) => (
            <li key={person.id} className="flex flex-wrap items-center gap-2 py-3">
              <span className="min-w-0 flex-1 basis-56">
                <span className="block text-lg font-bold wrap-anywhere">{person.email}{person.me && ' (you)'}</span>
                <span className="text-slate">{person.joined ? 'Can sign in' : 'Has not chosen a password yet'}</span>
              </span>
              <button type="button" onClick={() => send({ id: person.id, link: true }, 'Here is a new link')} className="pill border border-slate hover:bg-tint"><KeyRound size={18} aria-hidden /> New password link</button>
              {!person.me && <button type="button" onClick={() => takeOff(person)} aria-label={`Take ${person.email} off the team`} className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-tint"><Trash2 size={20} aria-hidden /></button>}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
