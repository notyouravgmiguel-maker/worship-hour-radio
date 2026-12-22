import { Check, HandHeart, Mail, Mic, PenLine, Phone, Quote, Trash2, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { BrandLogo } from '../src/components/BrandLogo'
import { niceDate, rowsOf, save, useLoad, type Row } from './api'
import { ask, say, sorry } from './ask'
import { phoneDigits } from './fields'
import { section } from './sections'
import { Badge, Top, useOverview, Waiting } from './Shell'

const kinds: Record<string, { name: string; Icon: typeof Mic; color: string }> = {
  testimony: { name: 'Testimony', Icon: PenLine, color: '#15803d' },
  prayer: { name: 'Prayer request', Icon: HandHeart, color: '#7c3aed' },
  journey: { name: 'Wants to be on The Journey', Icon: Mic, color: '#b45309' },
}

export function Reply({ contact }: { contact: string }) {
  const button = 'pill border border-slate hover:bg-line/50'
  const email = contact.match(/[^\s<>,;]+@[^\s<>,;]+\.[^\s<>,;]+/)?.[0]
  const phone = phoneDigits(contact.match(/\+?\d[\d\s().-]{7,}\d/)?.[0] ?? '')
  return (
    <>
      {phone && <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className={button}><BrandLogo brand="whatsapp" className="size-5" /> WhatsApp</a>}
      {phone && <a href={`tel:+${phone}`} className={button}><Phone size={18} aria-hidden /> Call</a>}
      {email && <Link to="/write" state={{ to: email }} className={button}><Mail size={18} aria-hidden /> Email</Link>}
    </>
  )
}

export function Messages() {
  const { data: rows, setData, error, reload } = useLoad(() => rowsOf('messages'))
  const { refresh } = useOverview()
  const [old, setOld] = useState(false)
  const shown = rows?.filter((m) => Boolean(m.handled) === old)

  async function change(message: Row, body: object, note: string, next: Row[]) {
    try {
      await save('messages', message.id, body)
      setData(next)
      say(note)
      refresh() // the number in the menu
    } catch (problem) {
      sorry((problem as Error).message)
    }
  }
  const tick = (m: Row) => change(m, { handled: !m.handled }, m.handled ? 'Moved back' : 'Done', rows!.map((r) => (r === m ? { ...m, handled: m.handled ? 0 : 1 } : r)))
  async function remove(m: Row) {
    if (await ask({ title: 'Delete this message?', text: 'It will be gone for ever.', yes: 'Delete it', no: 'Keep it' })) change(m, { delete: true }, 'Deleted', rows!.filter((r) => r !== m))
  }

  return (
    <>
      <Top of={section('messages')} />
      <div role="group" aria-label="Which messages" className="mt-6 grid grid-cols-2 gap-1 rounded-full bg-tint p-1 sm:max-w-sm">
        {[false, true].map((which) => (
          <button key={String(which)} type="button" aria-pressed={old === which} onClick={() => setOld(which)} className="min-h-12 cursor-pointer rounded-full text-lg font-semibold transition-colors aria-pressed:bg-amber aria-pressed:text-ink">
            {which ? 'Done' : 'To do'} {rows && <span className="tabular-nums">({rows.filter((m) => Boolean(m.handled) === which).length})</span>}
          </button>
        ))}
      </div>
      {!shown ? <Waiting error={error} retry={reload} /> : shown.length === 0 ? (
        <p className="mt-8 rounded-3xl bg-tint p-8 text-center text-lg text-slate">{old ? 'Nothing here yet.' : 'You have read everything. Well done!'}</p>
      ) : (
        <ul className="mt-6 grid gap-4">
          {shown.map((m) => {
            const kind = kinds[m.form]
            return (
              <li key={m.id} className="rounded-3xl bg-tint p-5">
                <div className="flex items-center gap-3">
                  <Badge of={kind} />
                  <div className="min-w-0">
                    <h2 className="text-xl leading-tight wrap-anywhere">{m.name || 'Someone who did not say their name'}</h2>
                    <p className="text-slate">{kind.name} • {niceDate(m.received_at)}</p>
                  </div>
                </div>
                {m.form === 'journey' && (
                  <dl className="mt-4 grid gap-x-6 gap-y-1 text-lg sm:grid-cols-2">
                    {[['Town', m.town], ['Song', m.song]].map(([what, value]) => value && <div key={what}><dt className="inline text-slate">{what}: </dt><dd className="inline font-semibold wrap-anywhere">{value}</dd></div>)}
                  </dl>
                )}
                {m.message && <p className="mt-4 max-w-prose text-lg wrap-anywhere whitespace-pre-line">{m.message}</p>}
                {/* Written by a stranger: shown, and only opened when it is a normal link */}
                {m.link && <p className="mt-3 wrap-anywhere">Music: {/^https?:\/\//i.test(m.link) ? <a href={m.link} target="_blank" rel="noreferrer nofollow" className="font-semibold underline underline-offset-4">{m.link}</a> : <strong>{m.link}</strong>}</p>}
                {m.contact && <p className="mt-3 wrap-anywhere">How to reach them: <strong>{m.contact}</strong></p>}
                {m.form !== 'journey' && <p className="mt-3 font-semibold">{m.on_air ? 'Yes, you may say this on air.' : 'Private. Do not say this on air.'}</p>}
                {m.form === 'testimony' && <p className="font-semibold">{m.on_site ? 'Yes, you may put this on the website.' : 'Do not put this on the website.'}</p>}
                <div className="mt-4 flex flex-wrap gap-2 [&>*]:px-4 max-sm:[&>*]:grow max-sm:[&>*]:basis-2/5">
                  <button type="button" onClick={() => tick(m)} className={`pill max-sm:basis-full! ${m.handled ? 'border border-slate hover:bg-line/50' : 'bg-amber text-ink'}`}>{m.handled ? <><Undo2 size={18} aria-hidden /> Move back</> : <><Check size={20} aria-hidden /> Done</>}</button>
                  {m.on_site && <Link to="/testimonies/new" state={{ name: m.name, text: m.message, agreed: 1 }} className="pill max-sm:basis-full! border border-slate hover:bg-line/50"><Quote size={18} aria-hidden /> Put on the website</Link>}
                  <Reply contact={m.contact} />
                  <button type="button" onClick={() => remove(m)} className="pill border border-slate hover:bg-line/50"><Trash2 size={18} aria-hidden /> Delete</button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
