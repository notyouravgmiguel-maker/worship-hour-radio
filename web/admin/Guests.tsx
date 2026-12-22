import { Check, Copy, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { asset } from '../src/lib'
import { call, niceDate, rowsOf, save, useLoad, type Row } from './api'
import { ask, say, sorry } from './ask'
import { Back } from './Edit'
import { Reply } from './Messages'
import { copy } from './Podcast'
import { section } from './sections'
import { Waiting } from './Shell'

/** Who is coming to one event */
export function Guests() {
  const { id } = useParams()
  const { data, setData, error, reload } = useLoad(async () => {
    const [event, guests] = await Promise.all([call<Row>(`admin.php?list=events&id=${id}`), rowsOf('guests')])
    return { event, guests: guests.filter((g) => g.event_id === event.id) }
  }, [id])
  const [coming, setComing] = useState(true)
  const area = section('events')
  if (!data) return <><Back of={area} /><Waiting error={error} retry={reload} /></>

  const { event, guests } = data
  const link = new URL(asset(`events/?event=${event.id}`), location.href).href
  const yes = guests.filter((g) => g.coming)
  const no = guests.filter((g) => !g.coming)
  const shown = coming ? yes : no

  async function change(guest: Row, body: object, note: string, next: Row[]) {
    try {
      await save('guests', guest.id, body)
      setData({ event, guests: next })
      say(note)
    } catch (problem) {
      sorry((problem as Error).message)
    }
  }
  async function remove(guest: Row) {
    if (await ask({ title: `Delete ${guest.name}?`, text: 'Their name, email and phone number will be gone for ever.', yes: 'Delete', no: 'Keep' })) change(guest, { delete: true }, 'Deleted', guests.filter((g) => g !== guest))
  }

  return (
    <>
      <Back of={area} title={event.name} />
      <p className="mt-2 text-lg text-slate">{[niceDate(event.date), event.place].filter(Boolean).join(' • ')}</p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {[[true, yes.reduce((n, g) => n + g.people, 0), yes.length] as const, [false, no.length, no.length] as const].map(([which, number]) => (
          <button key={String(which)} type="button" aria-pressed={coming === which} onClick={() => setComing(which)} className="cursor-pointer rounded-3xl bg-tint p-5 text-left transition active:scale-[0.98] aria-pressed:bg-amber aria-pressed:text-ink">
            <span className="block font-display text-5xl leading-none font-extrabold tabular-nums">{number}</span>
            <span className="mt-2 block text-lg font-semibold">{which ? 'coming' : 'cannot come'}</span>
          </button>
        ))}
      </div>
      {event.signup ? (
        <div className="mt-3 rounded-3xl border border-line p-5">
          <p className="text-lg font-bold">Send people this link to sign up</p>
          <p className="wrap-anywhere text-slate select-all">{link}</p>
          <button type="button" onClick={() => copy(link)} className="pill mt-3 border border-slate hover:bg-tint"><Copy size={18} aria-hidden /> Copy it</button>
        </div>
      ) : <p className="mt-3 rounded-3xl border border-line p-5 text-lg">People cannot sign up right now. Open the event and turn on “People can sign up”.</p>}
      {shown.length === 0 ? <p className="mt-6 rounded-3xl bg-tint p-8 text-center text-lg text-slate">{coming ? 'Nobody has signed up yet.' : 'Nobody has said no.'}</p> : (
        <ul className="mt-6 grid gap-3">
          {shown.map((g) => (
            <li key={g.id} className="rounded-3xl bg-tint p-5">
              <h2 className="text-xl leading-tight wrap-anywhere">{g.name}{g.coming && g.people > 1 ? ` and ${g.people - 1} more` : ''}</h2>
              <p className="wrap-anywhere text-slate">{[g.email, g.phone].filter(Boolean).join(' • ')}</p>
              <div className="mt-3 flex flex-wrap gap-2 [&>*]:px-4 max-sm:[&>*]:grow max-sm:[&>*]:basis-2/5">
                <Reply contact={`${g.phone} , ${g.email}`} />
                <button type="button" onClick={() => change(g, { coming: !g.coming }, 'Changed', guests.map((x) => (x === g ? { ...g, coming: g.coming ? 0 : 1 } : x)))} className="pill border border-slate hover:bg-line/50">
                  {g.coming ? <><X size={18} aria-hidden /> Not coming</> : <><Check size={18} aria-hidden /> Is coming</>}
                </button>
                <button type="button" onClick={() => remove(g)} className="pill border border-slate hover:bg-line/50"><Trash2 size={18} aria-hidden /> Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
