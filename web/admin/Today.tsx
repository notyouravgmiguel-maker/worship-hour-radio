import { ArrowRight, Check, Plus } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { rowsOf, useLoad } from './api'
import { OpenSite } from './Open'
import { Badge, useOverview } from './Shell'
import { sections } from './sections'

const guide = 'https://github.com/notyouravgmiguel-maker/worship-hour-radio/blob/main/docs/DEPLOY.md'

export function Today() {
  const { overview: o, error } = useOverview()
  const { data: site } = useLoad(() => rowsOf('site').then(([row]) => row))
  useEffect(() => {
    document.title = 'Admin | Worship Hour Radio'
  }, [])

  const hour = new Date().getHours()
  const steps = o && site ? [
    { done: Boolean(site.whatsapp || site.email), text: 'Add your phone number or email', to: '/station' },
    { done: site.people?.length > 0, text: 'Say who runs the station', to: '/station' },
    { done: Boolean(site.podcast_cover), text: 'Add your podcast picture', to: '/podcast' },
    { done: o.uploads_ready, text: 'Connect the storage, so you can upload files', to: `${guide}#uploads` },
    { done: o.email_ready, text: 'Connect email, so the site can write to people', to: '/email' },
    { done: o.samples === 0, text: 'Swap the sample episodes for real ones', to: '/episodes' },
  ] : []
  const done = steps.filter((s) => s.done).length
  const numbers = o && [
    { n: o.episodes_out, text: o.episodes_out === 1 ? 'episode people can hear' : 'episodes people can hear', to: '/episodes' },
    { n: o.new_messages, text: o.new_messages === 1 ? 'message to read' : 'messages to read', to: '/messages' },
    { n: o.subscribers, text: o.subscribers === 1 ? 'person on the waitlist' : 'people on the waitlist', to: '/waitlist' },
  ]

  return (
    <>
      <h1 className="text-4xl leading-tight sm:text-5xl">{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}</h1>
      <p className="mt-1 text-lg text-slate">What would you like to do?</p>
      {error && <p role="alert" className="mt-6 rounded-2xl border-2 border-fg p-4 font-semibold">{error}</p>}

      {o && !o.open && <OpenSite />}

      <Link to="/episodes/new" className="group mt-6 flex items-center gap-4 rounded-3xl bg-amber p-5 text-ink transition active:scale-[0.98] sm:p-7">
        <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-ink text-white"><Plus size={30} /></span>
        <span className="flex-1"><span className="block font-display text-2xl leading-tight font-bold sm:text-3xl">Add a new episode</span>Pick a recording, give it a name, done.</span>
        <ArrowRight size={26} aria-hidden className="transition-transform group-hover:translate-x-1 max-sm:hidden" />
      </Link>

      <ul className="mt-4 grid grid-cols-3 gap-3 sm:gap-4">
        {(numbers ?? [0, 1, 2].map(() => null)).map((item, i) => (
          <li key={i} className="min-h-28 rounded-3xl bg-tint">
            {item && (
              <Link to={item.to} className="block h-full rounded-3xl p-4 transition-colors hover:bg-line/50 sm:p-5">
                <span className="block font-display text-4xl leading-none font-extrabold tabular-nums sm:text-5xl">{item.n}</span>
                <span className="mt-2 block leading-snug text-pretty text-slate">{item.text}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>

      {o && (o.emails_lost > 0 || (o.email_error && o.emails_waiting > 0)) && (
        <div role="alert" className="mt-4 rounded-3xl border-2 border-fg p-5">
          <p className="text-lg font-semibold">Some emails are not going out ({o.emails_lost + o.emails_waiting}).</p>
          <p className="mt-1 wrap-anywhere text-slate">The mail service said: {o.email_error}</p>
          <Link to="/email" className="pill mt-3 border border-slate hover:bg-tint">Look at the email settings</Link>
        </div>
      )}

      {steps.length > 0 && done < steps.length && (
        <section className="mt-8 rounded-3xl border border-line p-5 sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl">Get your station ready</h2>
            <p className="text-slate">{done} of {steps.length} done</p>
          </div>
          <div aria-hidden className="mt-3 h-3 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-[#15803d]" style={{ width: `${(done / steps.length) * 100}%` }} /></div>
          <ul className="mt-3 divide-y divide-line">
            {[...steps].sort((a, b) => Number(a.done) - Number(b.done)).map((step) => {
              const inside = (
                <>
                  <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full ${step.done ? 'bg-[#15803d] text-white' : 'border-2 border-slate'}`}>{step.done && <Check size={18} strokeWidth={3} />}</span>
                  <span className={`flex-1 ${step.done ? 'text-slate line-through' : 'font-semibold'}`}>{step.text}</span>
                  {step.done ? <span className="sr-only">Done</span> : <ArrowRight size={20} aria-hidden className="shrink-0 text-slate" />}
                </>
              )
              const row = 'flex min-h-14 items-center gap-3 text-lg'
              return <li key={step.text}>{step.done ? <div className={row}>{inside}</div> : step.to.startsWith('/') ? <Link to={step.to} className={row}>{inside}</Link> : <a href={step.to} target="_blank" rel="noreferrer" className={row}>{inside}</a>}</li>
            })}
          </ul>
        </section>
      )}

      <h2 className="mt-10 text-2xl">Everything you can change</h2>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {sections.map((s) => (
          <li key={s.path}>
            <Link to={`/${s.path}`} className="flex h-full flex-col gap-3 rounded-3xl bg-tint p-4 transition hover:bg-line/50 active:scale-[0.98] sm:p-5">
              <Badge of={s} big />
              <span><span className="block font-display text-xl leading-tight font-bold">{s.name}</span><span className="mt-1 block leading-snug text-pretty text-slate">{s.hint}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
