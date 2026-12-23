import { useCallback, useEffect, useState } from 'react'
import { asset } from '../src/lib'
import { sorry } from './ask'

/** A row of any list in api/admin.php. Which fields it has is in sections.ts */
export type Row = { id: number } & Record<string, any>

export type Overview = Record<'episodes_out' | 'scheduled' | 'drafts' | 'samples' | 'new_messages' | 'new_comments' | 'subscribers' | 'emails_waiting' | 'emails_lost', number> & {
  email_error: string | null
  email_ready: boolean
  uploads_ready: boolean
  timer_ready: boolean
  /** Visitors see the whole site, not only the waitlist */
  open: boolean
  /** When Spotify, Apple and Amazon last read the podcast feed */
  feed_readers: Record<string, string>
  launched: boolean
  /** For the bell, newest first. about: the event's or the row's id */
  recent: { kind: 'message' | 'comment' | 'joined' | 'coming' | 'not_coming'; what: string; who: string; about: number; at: string }[]
}

/** Asks one of the scripts in api/. With a body it is a POST. Throws with a sentence that can be shown. */
export async function call<T = any>(path: string, body?: object): Promise<T> {
  let response: Response
  try {
    response = await fetch(asset(`api/${path}`), body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error('We could not reach the site. Check your internet and try again.')
  }
  const answer = await response.json().catch(() => null)
  if (response.status === 401 && !path.startsWith('session')) dispatchEvent(new Event('signed-out'))
  if (!response.ok || !answer) throw new Error(answer?.error ?? 'Something went wrong. Please try again.')
  return answer
}

export const save = (list: string, id: number | undefined, body: object) => call<Row>(`admin.php?list=${list}${id ? `&id=${id}` : ''}`, body)
export const rowsOf = (list: string) => call<{ rows: Row[] }>(`admin.php?list=${list}`).then(({ rows }) => rows)

/** Loads when the page opens, and again after signing back in */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const reload = useCallback(() => {
    let old = false
    setError('')
    load().then(
      (fresh) => old || setData(fresh),
      (problem: Error) => old || setError(problem.message),
    )
    return () => {
      old = true
    }
  }, deps)
  useEffect(() => reload(), [reload])
  useEffect(() => {
    if (!error) return
    const again = () => void reload()
    addEventListener('signed-in', again)
    return () => removeEventListener('signed-in', again)
  }, [error, reload])
  return { data, setData, error, reload }
}

/** Sends one part. fetch cannot tell how far an upload is */
const send = (form: FormData, onProgress: (bytes: number) => void) =>
  new Promise<{ url?: string; copy?: 'later' | 'first' | null }>((done, fail) => {
    const request = new XMLHttpRequest()
    request.open('POST', asset('api/upload.php'))
    // A frozen connection would wait for ever. A minute without any movement: stop, and upload() sends this part again
    let quiet = 0
    const moving = () => {
      clearTimeout(quiet)
      quiet = window.setTimeout(() => request.abort(), 60000)
    }
    request.onloadend = () => clearTimeout(quiet)
    request.upload.onprogress = (e) => {
      moving()
      onProgress(e.loaded)
    }
    request.onload = () => {
      let answer
      try {
        answer = JSON.parse(request.responseText)
      } catch {} // the host itself does not answer in JSON
      if (request.status === 200 && answer) done(answer)
      else fail(new Error(answer?.error ?? 'The hosting did not take the file. Please try again.'))
    }
    request.onabort = () => fail(new Error('Your internet keeps stopping. Please try again on a better connection.'))
    request.onerror = () => fail(new Error('The upload stopped. Check your internet and try again.'))
    moving()
    request.send(form)
  })

/** Sends a file in parts (see api/upload.php). Gives its address back. */
export async function upload(file: Blob, name: string, onProgress: (part: number) => void) {
  const { key, part } = await call<{ key: string; part: number }>('upload.php', { type: file.type, size: file.size, name })
  // A tablet that falls asleep would stop a long upload
  const awake = await navigator.wakeLock?.request('screen').catch(() => undefined)
  try {
    for (let from = 0; ; from += part) {
      const form = new FormData()
      for (const [field, value] of Object.entries({ key, size: String(file.size), from: String(from) })) form.append(field, value)
      form.append('part', file.slice(from, from + part), 'part')
      let last: Awaited<ReturnType<typeof send>> = {}
      for (let tries = 1; ; tries++) {
        try {
          const { url, copy } = await send(form, (bytes) => onProgress(Math.min(1, (from + bytes) / file.size)))
          last = { url, copy }
          break
        } catch (problem) {
          if (tries === 4) throw problem
          await new Promise((go) => setTimeout(go, tries * 2000)) // a short gap in the connection
        }
      }
      if (!last.url) continue
      if (!last.copy) return last.url
      const copying = call<{ url: string; copied: boolean }>('upload.php', { copy: key }).catch(() => ({ url: last.url!, copied: false })).then((copy) => {
        if (!copy.copied) sorry('Uploaded, but the extra copy in your storage did not work')
        return copy.url
      })
      return last.copy === 'first' ? await copying : last.url
    }
  } finally {
    awake?.release()
  }
}

// The station's clock, wherever the admin is. The database uses it too.
const clock = { timeZone: 'Africa/Lagos' }
/** Now, as the database writes it: 2026-12-22 18:30 */
export const stationNow = () => new Date().toLocaleString('sv-SE', { ...clock, dateStyle: 'short', timeStyle: 'short' })
/** "2026-12-22 18:30:00" or "2026-12-22" -> "Tue, 22 Dec 2026, 18:30" */
export function niceDate(value: string) {
  const [day, time] = value.split(' ')
  const nice = new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return time ? `${nice}, ${time.slice(0, 5)}` : nice
}
