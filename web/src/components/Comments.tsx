import { MessageCircle } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import type { Episode } from '../content'
import { asset } from '../lib'

type Comment = { name: string; text: string; date: string }

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** What listeners say about one episode. New ones wait until the team has read them. */
export function Comments({ episode }: { episode: Episode }) {
  const [comments, setComments] = useState<Comment[]>()
  const [state, setState] = useState<'closed' | 'open' | 'sending' | 'sent'>('closed')
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(asset(`api/comments.php?episode=${encodeURIComponent(episode.slug)}`))
      .then((answer) => (answer.ok ? answer.json() : Promise.reject(answer.status)))
      .then((answer) => setComments(answer.comments))
      .catch(() => {}) // the page is complete without them
  }, [])

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state === 'sending') return
    const body = JSON.stringify({ ...Object.fromEntries(new FormData(e.currentTarget)), episode: episode.slug })
    setState('sending')
    setError('')
    try {
      const response = await fetch(asset('api/comments.php'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
      const answer = await response.json()
      if (!response.ok) throw new Error(answer.error, { cause: 'server' })
      setState('sent')
    } catch (problem) {
      setError(problem instanceof Error && problem.cause === 'server' ? problem.message : 'It did not send. Check your connection and try again.')
      setState('open')
    }
  }

  if (!comments) return null
  return (
    <section className="mt-10 max-w-3xl sm:mt-16">
      <h2 className="text-3xl">Comments</h2>
      {comments.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {comments.map((c, i) => (
            <li key={i} className="py-4">
              <p><span className="font-semibold wrap-anywhere">{c.name}</span> <span className="text-slate">• {day.format(new Date(c.date))}</span></p>
              <p className="mt-1 text-lg wrap-anywhere whitespace-pre-line">{c.text}</p>
            </li>
          ))}
        </ul>
      )}
      {state === 'sent' ? (
        <p role="status" className="mt-4 text-lg">Thank you! Your comment shows here once we have read it.</p>
      ) : state === 'closed' ? (
        <>
          {comments.length === 0 && <p className="mt-2 text-lg text-slate">Did this episode speak to you? Be the first to say so.</p>}
          <button type="button" onClick={() => setState('open')} className="pill mt-4 border border-line hover:bg-tint"><MessageCircle size={18} aria-hidden /> Write a comment</button>
        </>
      ) : (
        <form onSubmit={send} className="mt-5 grid gap-5">
          <label><span className="font-semibold">Your name</span><input name="name" autoFocus required maxLength={60} autoComplete="name" className="field" /></label>
          <label><span className="font-semibold">Your comment</span><textarea name="text" required rows={4} maxLength={1000} className="field" /></label>
          {/* People never see this. Spam programs fill it in. */}
          <div className="hidden" aria-hidden><input name="leave_empty" tabIndex={-1} autoComplete="off" /></div>
          <p role="alert" className="rounded-xl border-2 border-fg bg-card p-4 font-semibold empty:hidden">{error}</p>
          <div>
            <button type="submit" aria-disabled={state === 'sending'} className="pill bg-amber px-8 text-lg text-ink hover:bg-fg hover:text-page aria-disabled:opacity-60">{state === 'sending' ? 'Sending…' : 'Send'}</button>
            <p className="mt-3 text-slate">Everyone can see your name and comment, after we have read it.</p>
          </div>
        </form>
      )}
    </section>
  )
}
