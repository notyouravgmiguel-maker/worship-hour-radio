import { Clock } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Episode } from '../content'
import { asset, load, save } from '../lib'

type Comment = { name: string; text: string; reply: string; date: string }

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const first = 5
const week = 7 * 86400000

/** One comment: a round letter, the name, and what they wrote */
function Said({ name, note, text, children }: { name: string; note: ReactNode; text: string; children?: ReactNode }) {
  return (
    <li className="flex gap-3 sm:gap-4">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-amber font-display text-xl font-bold text-ink">{name.trim().normalize('NFC').match(/\p{L}\p{M}*/u)?.[0].toUpperCase() ?? '♪'}</span>
      <div className="min-w-0 grow">
        <p className="leading-snug"><span className="text-lg font-semibold wrap-anywhere">{name}</span> <span className="text-slate">{note}</span></p>
        <p className="mt-1 text-lg wrap-anywhere whitespace-pre-line">{text}</p>
        {children}
      </div>
    </li>
  )
}

/** What listeners say about one episode. New ones wait until the team has read them. */
export function Comments({ episode }: { episode: Episode }) {
  const [comments, setComments] = useState<Comment[]>()
  const [text, setText] = useState('')
  const [all, setAll] = useState(false)
  const [state, setState] = useState<'ready' | 'sending' | 'sent'>('ready')
  const [error, setError] = useState('')
  // Your own new comment shows to you right away, from this device, for a week at most
  const key = `comment:${episode.slug}`
  const [mine, setMine] = useState(() => load<{ name: string; text: string; at: number } | null>(key, null))

  useEffect(() => {
    fetch(asset(`api/comments.php?episode=${encodeURIComponent(episode.slug)}`))
      .then((answer) => (answer.ok ? answer.json() : Promise.reject(answer.status)))
      .then((answer) => setComments(answer.comments))
      .catch(() => {}) // the page is complete without them
  }, [])

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state === 'sending') return
    const typed = Object.fromEntries(new FormData(e.currentTarget)) as { name: string; text: string }
    setState('sending')
    setError('')
    try {
      const response = await fetch(asset('api/comments.php'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...typed, episode: episode.slug }) })
      const answer = await response.json()
      if (!response.ok) throw new Error(answer.error, { cause: 'server' })
      const own = { name: typed.name.trim(), text: typed.text.replaceAll('\r\n', '\n').trim(), at: Date.now() }
      save(key, own)
      save('comment-name', own.name)
      setMine(own)
      setText('')
      setState('sent')
    } catch (problem) {
      setError(problem instanceof Error && problem.cause === 'server' ? problem.message : 'It did not send. Check your connection and try again.')
      setState('ready')
    }
  }

  if (!comments) return null
  const waiting = mine && Date.now() - mine.at < week && !comments.some((c) => c.name === mine.name && c.text.replaceAll('\r\n', '\n') === mine.text)
  return (
    <section className="mt-10 max-w-3xl sm:mt-16">
      <h2 className="text-3xl">Comments {comments.length > 0 && <span className="text-slate tabular-nums">({comments.length})</span>}</h2>
      <form onSubmit={send} className="mt-4 rounded-3xl bg-tint p-4 sm:p-5">
        <label>
          <span className="text-lg font-semibold">{comments.length > 0 ? 'What did this episode say to you?' : 'Did this episode speak to you? Be the first to say so.'}</span>
          <textarea name="text" required rows={text ? 4 : 2} maxLength={1000} value={text} onChange={(e) => { setText(e.target.value); if (state === 'sent') setState('ready') }} placeholder="Write your comment" className="field" />
        </label>
        {/* The rest comes once someone starts to write */}
        {text && (
          <div className="mt-4 grid gap-4 transition-opacity duration-200 starting:opacity-0">
            <label><span className="font-semibold">Your name</span><input name="name" required maxLength={60} autoComplete="name" defaultValue={load('comment-name', '')} className="field" /></label>
            {/* People never see this. Spam programs fill it in. */}
            <div className="hidden" aria-hidden><input name="leave_empty" tabIndex={-1} autoComplete="off" /></div>
            <p role="alert" className="rounded-xl border-2 border-fg bg-card p-4 font-semibold empty:hidden">{error}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button type="submit" aria-disabled={state === 'sending'} className="pill bg-amber px-8 text-lg text-ink aria-disabled:opacity-60">{state === 'sending' ? 'Sending…' : 'Send'}</button>
              <p className="min-w-0 basis-56 grow text-slate">We read it first. Then everyone can see your name and comment.</p>
            </div>
          </div>
        )}
        <p role="status" className="mt-3 text-lg font-semibold empty:hidden">{state === 'sent' && 'Thank you! We got your comment.'}</p>
      </form>
      {(waiting || comments.length > 0) && (
        <ul className="mt-8 grid gap-7">
          {waiting && <Said name={mine.name} text={mine.text} note={<span className="inline-flex items-center gap-1.5"><Clock size={16} aria-hidden /> Only you see this until we have read it</span>} />}
          {comments.slice(0, all ? undefined : first).map((c, i) => (
            <Said key={i} name={c.name} text={c.text} note={day.format(new Date(c.date))}>
              {c.reply && (
                <div className="mt-3 rounded-2xl rounded-tl-md bg-tint p-4">
                  <p className="font-semibold">Worship Hour Radio</p>
                  <p className="mt-1 text-lg wrap-anywhere whitespace-pre-line">{c.reply}</p>
                </div>
              )}
            </Said>
          ))}
        </ul>
      )}
      {!all && comments.length > first && <button type="button" onClick={() => setAll(true)} className="pill mt-6 border border-line hover:bg-tint">Show all {comments.length} comments</button>}
    </section>
  )
}
