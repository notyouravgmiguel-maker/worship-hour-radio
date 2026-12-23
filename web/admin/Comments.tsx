import { Check, EyeOff, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { asset } from '../src/lib'
import { niceDate, rowsOf, save, useLoad, type Row } from './api'
import { ask, say, sorry } from './ask'
import { section } from './sections'
import { Top, useOverview, Waiting } from './Shell'
import { OneSwitch } from './Words'

/** What listeners wrote under episodes. Nothing shows on the site before a yes here */
export function Comments() {
  const { data: rows, setData, error, reload } = useLoad(() => rowsOf('comments'))
  const { refresh } = useOverview()
  const [shows, setShows] = useState(false)
  const shown = rows?.filter((c) => Boolean(c.approved) === shows)

  async function change(comment: Row, body: object, note: string, next: Row[]) {
    try {
      await save('comments', comment.id, body)
      setData(next)
      say(note)
      refresh()
    } catch (problem) {
      sorry((problem as Error).message)
    }
  }
  const allow = (c: Row) => change(c, { approved: !c.approved }, c.approved ? 'Hidden' : 'It is on the site', rows!.map((r) => (r === c ? { ...c, approved: c.approved ? 0 : 1 } : r)))
  async function remove(c: Row) {
    if (await ask({ title: 'Delete this comment?', text: 'It will be gone for ever.', yes: 'Delete it', no: 'Keep it' })) change(c, { delete: true }, 'Deleted', rows!.filter((r) => r !== c))
  }

  return (
    <>
      <Top of={section('comments')} />
      <div className="mt-6"><OneSwitch name="feature.comments" label="People can write comments" hint="They show under an episode after you say yes." /></div>
      <div role="group" aria-label="Which comments" className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-tint p-1 sm:max-w-sm">
        {[false, true].map((which) => (
          <button key={String(which)} type="button" aria-pressed={shows === which} onClick={() => setShows(which)} className="min-h-12 cursor-pointer rounded-full text-lg font-semibold transition-colors aria-pressed:bg-amber aria-pressed:text-ink">
            {which ? 'On the site' : 'New'} {rows && <span className="tabular-nums">({rows.filter((c) => Boolean(c.approved) === which).length})</span>}
          </button>
        ))}
      </div>
      {!shown ? <Waiting error={error} retry={reload} /> : shown.length === 0 ? (
        <p className="mt-6 rounded-3xl bg-tint p-8 text-center text-lg text-slate">{shows ? 'No comments on the site yet.' : 'Nothing new to read.'}</p>
      ) : (
        <ul className="mt-6 grid gap-4">
          {shown.map((c) => (
            <li key={c.id} className="rounded-3xl bg-tint p-5">
              <h2 className="text-xl leading-tight wrap-anywhere">{c.name}</h2>
              <p className="text-slate">About <a href={asset(`episodes/${c.slug}/`)} target="_blank" rel="noreferrer" className="font-semibold wrap-anywhere underline underline-offset-4">{c.episode}</a> • {niceDate(c.created_at)}</p>
              <p className="mt-3 max-w-prose text-lg wrap-anywhere whitespace-pre-line">{c.text}</p>
              <div className="mt-4 flex flex-wrap gap-2 [&>*]:px-4 max-sm:[&>*]:grow">
                <button type="button" onClick={() => allow(c)} className={`pill ${c.approved ? 'border border-slate hover:bg-line/50' : 'bg-amber text-ink'}`}>{c.approved ? <><EyeOff size={18} aria-hidden /> Hide it</> : <><Check size={20} aria-hidden /> Show it on the site</>}</button>
                <button type="button" onClick={() => remove(c)} className="pill border border-slate hover:bg-line/50"><Trash2 size={18} aria-hidden /> Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
