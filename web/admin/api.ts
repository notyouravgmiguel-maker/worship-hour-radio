import { useCallback, useEffect, useState } from 'react'
import { asset } from '../src/lib'

/** A row of any list in api/admin.php. Which fields it has is in sections.ts */
export type Row = { id: number } & Record<string, any>

export type Overview = Record<'episodes_out' | 'scheduled' | 'drafts' | 'samples' | 'new_messages' | 'subscribers' | 'emails_waiting' | 'emails_lost', number> & {
  email_error: string | null
  email_ready: boolean
  uploads_ready: boolean
  timer_ready: boolean
  /** Visitors see the whole site, not only the waitlist */
  open: boolean
  launched: boolean
  /** For the bell, newest first. about: the event's or the row's id */
  recent: { kind: 'message' | 'joined' | 'coming' | 'not_coming'; what: string; who: string; about: number; at: string }[]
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

/** Sends a file straight to the storage and gives its address back */
/** One request with a file in it. fetch cannot tell how far an upload is */
const send = (method: string, url: string, body: Blob | FormData, onProgress: (bytes: number) => void) =>
  new Promise<void>((done, fail) => {
    const request = new XMLHttpRequest()
    request.open(method, url)
    if (body instanceof Blob) request.setRequestHeader('Content-Type', body.type)
    request.upload.onprogress = (e) => onProgress(e.loaded)
    request.onload = () => {
      if (request.status === 200) return done()
      let said: string | undefined
      try {
        said = JSON.parse(request.responseText).error
      } catch {} // the storage and the host itself do not answer in JSON
      fail(new Error(said ?? 'The storage did not take the file. Please try again.'))
    }
    request.onerror = () => fail(new Error('The upload stopped. Check your internet and try again.'))
    request.send(body)
  })

/** Sends a file to the hosting, or to R2 when that is set up (see api/upload.php). Gives its address back. */
export async function upload(file: Blob, name: string, onProgress: (part: number) => void) {
  const { url, upload_url, key, part } = await call<{ url: string; upload_url?: string; key: string; part: number }>('upload.php', { type: file.type, size: file.size, name })
  // A tablet that falls asleep would stop a long upload
  const awake = await navigator.wakeLock?.request('screen').catch(() => undefined)
  try {
    if (upload_url) await send('PUT', upload_url, file, (bytes) => onProgress(bytes / file.size))
    else
      for (let from = 0; from < file.size; from += part) {
        const form = new FormData()
        const fields = { key, size: String(file.size), from: String(from) }
        for (const [field, value] of Object.entries(fields)) form.append(field, value)
        form.append('part', file.slice(from, from + part), 'part')
        for (let tries = 1; ; tries++) {
          try {
            await send('POST', asset('api/upload.php'), form, (bytes) => onProgress(Math.min(1, (from + bytes) / file.size)))
            break
          } catch (problem) {
            if (tries === 4) throw problem
            await new Promise((go) => setTimeout(go, tries * 2000)) // a short gap in the connection
          }
        }
      }
  } finally {
    awake?.release()
  }
  return url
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
