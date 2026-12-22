import { Check, Send, TriangleAlert } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { call, useLoad } from './api'
import { ask, say } from './ask'
import { SaveBar, useKeepSafe } from './Edit'
import { section } from './sections'
import { Top, Waiting } from './Shell'

type Settings = { mail_from: string; has_resend_key: boolean; gmail_user: string; has_gmail_password: boolean; smtp_host: string; smtp_port: string; smtp_user: string; has_smtp_password: boolean; notify: string[]; senders: string[]; quick_first: string; news_first: string; ran: number | null; command: string }
type Name = 'mail_from' | 'resend_key' | 'gmail_user' | 'gmail_password' | 'smtp_host' | 'smtp_port' | 'smtp_user' | 'smtp_password' | 'notify'
type Secret = 'resend_key' | 'gmail_password' | 'smtp_password'
const called = (sender: string) => (sender === 'Mailbox' ? 'your own mailbox' : sender)

function Step({ done, title, children }: { done: boolean; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-white ${done ? 'bg-[#15803d]' : 'bg-[#b45309]'}`}>{done ? <Check size={18} strokeWidth={3} /> : <TriangleAlert size={17} />}</span>
      <div className="min-w-0"><p className="text-lg font-bold">{title}</p><div className="text-slate">{children}</div></div>
    </li>
  )
}

const Out = ({ to, children }: { to: string; children: string }) => <a href={to} target="_blank" rel="noreferrer" className="font-semibold text-fg underline underline-offset-4">{children}</a>

export function Email() {
  const { data, setData, error: missing, reload } = useLoad(() => call<Settings>('email.php'))
  const [typed, setTyped] = useState<Partial<Record<Name, string>>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tests, setTests] = useState<{ to: string; tests: { name: string; error: string }[] }>()
  useKeepSafe(Object.keys(typed).length > 0)
  const area = section('email')
  if (!data) return <><Top of={area} /><Waiting error={missing} retry={reload} /></>

  const now: Record<Name, string> = { mail_from: data.mail_from, resend_key: '', gmail_user: data.gmail_user, gmail_password: '', smtp_host: data.smtp_host, smtp_port: data.smtp_port, smtp_user: data.smtp_user, smtp_password: '', notify: data.notify.join('\n') }
  const box = (name: Name, more: object = {}) => ({ id: name, value: typed[name] ?? now[name], onChange: (e: { target: { value: string } }) => setTyped({ ...typed, [name]: e.target.value }), className: 'field', autoComplete: 'off', ...more })

  async function store(body: object, note: string) {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      setData(await call<Settings>('email.php', body))
      say(note)
      setBusy(false)
      return true
    } catch (problem) {
      setError((problem as Error).message)
      setBusy(false)
      return false
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    // An empty key box means: keep the one that is there
    const { notify, resend_key, gmail_password, smtp_password, ...plain } = typed
    const body = { ...plain, ...(resend_key && { resend_key }), ...(gmail_password && { gmail_password }), ...(smtp_password && { smtp_password }), ...(notify !== undefined && { notify: notify.split(/[\s,;]+/).filter(Boolean) }) }
    if (await store(body, 'Saved')) {
      setTyped({})
      setTests(undefined)
    }
  }
  async function remove(name: Secret) {
    if (await ask({ title: 'Take it out?', text: 'Emails will not go out this way until you put a new one in.', yes: 'Take it out', no: 'Keep it' })) store({ [name]: '' }, 'Taken out')
  }
  async function test() {
    setBusy(true)
    setError('')
    try {
      setTests(await call('email.php', { test: true }))
    } catch (problem) {
      setError((problem as Error).message)
    }
    setBusy(false)
  }

  const kept = (name: Secret) => (
    <p className="mt-1.5 text-slate">One is saved. We never show it. <button type="button" onClick={() => remove(name)} className="min-h-11 cursor-pointer font-semibold underline underline-offset-4">Take it out</button></p>
  )
  const working = data.ran !== null && data.ran < 900
  const card = 'grid gap-5 rounded-3xl border border-line p-5 sm:p-7'

  return (
    <>
      <Top of={area} />
      <p className="mt-4 text-slate">PHPMailer is built in and sends every email. You only tell it which account to use.</p>
      <section className="mt-8 rounded-3xl bg-tint p-5 sm:p-7">
        <h2 className="sr-only">Is it working?</h2>
        <ul className="grid gap-5">
          <Step done={data.senders.length > 0} title={data.senders.length > 0 ? `Emails go out through ${data.senders.map(called).join(', then ')}` : 'Choose who sends your emails'}>
            {data.senders.length > 0 ? 'Send yourself a test to be sure.' : 'Fill in one of the three below: Gmail, your own mailbox or Resend. One is enough.'}
          </Step>
          <Step done={working} title={working ? 'The email timer is running' : 'The email timer is not running'}>
            {working ? 'It looks for new emails to send all the time.' : (
              <>Nothing goes out without it. In cPanel, open <strong>Cron Jobs</strong>, choose “Once per minute”, and paste this: <code className="mt-2 block rounded-xl bg-card p-3 text-sm wrap-anywhere text-fg select-all">{data.command}</code></>
            )}
          </Step>
        </ul>
        {data.senders.length > 0 && <button type="button" onClick={test} aria-disabled={busy} className="pill mt-5 bg-amber text-ink aria-disabled:opacity-60"><Send size={18} aria-hidden /> {busy ? 'One moment…' : 'Send me a test'}</button>}
        <div role="status">
          {tests?.tests.map(({ name, error: why }) => (
            <p key={name} className="mt-4 font-semibold wrap-anywhere">{why ? `It did not work. ${why}` : `We sent a test through ${called(name)} to ${tests.to}. Look in your inbox, and in spam.`}</p>
          ))}
        </div>
      </section>

      {data.senders.length > 1 && (
        <section className={`${card} mt-6`}>
          <div><h2 className="text-2xl">Who goes first?</h2><p className="text-slate">The others help when the first cannot send. Resend stops at 100 emails a day on its free plan, so with a long waitlist let another one send the news.</p></div>
          {([['quick_first', 'Quick ones', 'Confirming an email, event answers, and what the team gets. Always sent before the news.'], ['news_first', 'News for the whole waitlist', 'New episodes, events, and the day the website opens.']] as const).map(([name, title, text]) => (
            <fieldset key={name}>
              <legend className="text-lg font-bold">{title}</legend>
              <p className="text-slate">{text}</p>
              <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
                {[...data.senders].sort().map((who) => (
                  <label key={who} className="cursor-pointer rounded-2xl border-2 border-line p-4 text-center text-lg font-bold transition-colors hover:bg-tint has-checked:border-amber has-checked:bg-amber has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-(--focus)">
                    <input type="radio" name={name} checked={data[name] === who} onChange={() => store({ [name]: who }, 'Saved')} className="sr-only" />{who === 'Mailbox' ? 'My mailbox' : who}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </section>
      )}

      <form onSubmit={submit} className="mt-6">
        <div className="grid gap-6">
          <section className={card}>
            <div><h2 className="text-2xl">Gmail</h2><p className="text-slate">The easy way. Up to about 500 emails a day. Use an account made for the station: people see its address.</p></div>
            <div><label htmlFor="gmail_user" className="text-lg font-bold">Gmail address</label><input {...box('gmail_user', { type: 'email', maxLength: 190 })} /></div>
            <div>
              <label htmlFor="gmail_password" className="text-lg font-bold">App password</label>
              <p className="text-slate">Not your normal password. Turn on 2-Step Verification, then make one at <Out to="https://myaccount.google.com/apppasswords">Google’s app passwords</Out>. It has 16 letters.</p>
              <input {...box('gmail_password', { type: 'password', autoComplete: 'new-password', maxLength: 40 })} />
              {data.has_gmail_password && kept('gmail_password')}
            </div>
          </section>
          <section className={card}>
            <div><h2 className="text-2xl">Your own mailbox</h2><p className="text-slate">Any email account that gives you a mail server, such as hello@yourname.com on your hosting. Make one in cPanel under <strong>Email Accounts</strong>, then press <strong>Connect Devices</strong> there to see these answers.</p></div>
            <div><label htmlFor="smtp_user" className="text-lg font-bold">Email address</label><input {...box('smtp_user', { type: 'email', maxLength: 190 })} /></div>
            <div>
              <label htmlFor="smtp_password" className="text-lg font-bold">Its password</label>
              <input {...box('smtp_password', { type: 'password', autoComplete: 'new-password', maxLength: 200 })} />
              {data.has_smtp_password && kept('smtp_password')}
            </div>
            <div className="grid gap-5 sm:grid-cols-[1fr_10rem]">
              <div><label htmlFor="smtp_host" className="text-lg font-bold">Outgoing server</label><input {...box('smtp_host', { placeholder: 'mail.yourname.com', maxLength: 190, inputMode: 'url' })} /></div>
              <div><label htmlFor="smtp_port" className="text-lg font-bold">Port</label><select {...box('smtp_port')}><option>465</option><option>587</option></select></div>
            </div>
          </section>
          <section className={card}>
            <div><h2 className="text-2xl">Resend</h2><p className="text-slate">For when you have your own website address. Free up to 100 emails a day. With both filled in, you choose which one goes first.</p></div>
            <div><label htmlFor="mail_from" className="text-lg font-bold">Send from</label><p className="text-slate">Such as hello@yourname.com. Add that name to <Out to="https://resend.com/domains">Resend’s domains</Out> first.</p><input {...box('mail_from', { type: 'email', maxLength: 190 })} /></div>
            <div>
              <label htmlFor="resend_key" className="text-lg font-bold">Key</label>
              <p className="text-slate">Make one at <Out to="https://resend.com/api-keys">Resend’s API keys</Out>, with “Sending access”.</p>
              <input {...box('resend_key', { type: 'password', autoComplete: 'new-password', maxLength: 210 })} />
              {data.has_resend_key && kept('resend_key')}
            </div>
          </section>
          <section className={card}>
            <div>
              <h2><label htmlFor="notify" className="text-2xl">Who should hear when something arrives?</label></h2>
              <p className="text-slate">Everyone who can sign in here gets an email already. Add others, one on each line.</p>
              <textarea {...box('notify', { rows: 3, inputMode: 'email' })} />
            </div>
          </section>
        </div>
        <SaveBar error={error} busy={busy} dirty={Object.keys(typed).length > 0} />
      </form>
    </>
  )
}
