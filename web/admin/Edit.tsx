import { ArrowLeft, Image, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useBlocker, useLocation, useNavigate, useParams } from 'react-router'
import { asset } from '../src/lib'
import { call, save, useLoad, type Row } from './api'
import { ask, say } from './ask'
import { FieldRow } from './fields'
import { Podcast } from './Podcast'
import type { Section } from './sections'
import { Badge, Top, Waiting } from './Shell'

/** Asks before leaving a page with changes that are not saved. Set the answer to true right before leaving on purpose. */
export function useKeepSafe(dirty: boolean) {
  const leaving = useRef(false)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    ask({ title: 'Leave without saving?', text: 'What you changed here will be lost.', yes: 'Leave', no: 'Stay here' }).then((yes) => (yes ? blocker.proceed() : blocker.reset()))
  }, [blocker.state])
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [dirty])
  return leaving
}

/** The big button that stays in sight, with what went wrong above it */
export function SaveBar({ error, busy, uploading, dirty, text = ['Save', 'Saving…'], children }: { text?: [string, string]; error: string; busy: boolean; uploading?: boolean; dirty?: boolean; children?: ReactNode }) {
  return (
    <div data-save className="frosted sticky bottom-0 z-20 -mx-4 mt-8 border-t border-line bg-page/85 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8">
      <p role="alert" className="mb-3 rounded-xl border-2 border-fg bg-card p-3 text-lg font-semibold empty:hidden">{error}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" aria-disabled={busy || uploading} className="pill min-h-14 flex-1 bg-amber px-10 text-xl text-ink hover:bg-fg hover:text-page aria-disabled:opacity-60 sm:min-w-48 sm:flex-none">
          {uploading ? 'Wait, still sending the file…' : busy ? text[1] : text[0]}
        </button>
        {dirty && !busy && !uploading && <p role="status" className="font-semibold max-sm:sr-only">Not saved yet</p>}
        {children}
      </div>
    </div>
  )
}

const slugOf = (title: string) => title.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 90).replace(/^-|-$/g, '') || 'episode'

/** Adds or changes one row of any list */
export function Edit({ of, only }: { of: Section; only?: number }) {
  const params = useParams()
  const id = only ?? (params.id === 'new' && !of.fixed ? undefined : Number(params.id))
  // What a message already says, when a testimony is made from it
  const start: Partial<Row> = { ...of.start, ...useLocation().state }
  const { data: before, setData, error: missing, reload } = useLoad(async (): Promise<Partial<Row>> => (id === undefined ? start : call<Row>(`admin.php?list=${of.list}&id=${id}`)), [id, of.list])
  const [changes, setChanges] = useState<Partial<Row>>({})
  const [uploads, setUploads] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const navigate = useNavigate()
  const leaving = useKeepSafe(Object.keys(changes).length > 0 || uploads > 0)
  const fields = [...of.fields!, ...(of.more ?? [])]
  const row = { ...before, ...changes }

  if (!before) return <><Back of={of} only={only} /><Waiting error={missing} retry={reload} /></>

  /** Shows the question that is not answered well, also when it is behind "More choices" */
  function pointAt(name: string) {
    const at = form.current?.querySelector<HTMLElement>(`[data-field="${name}"]`)
    if (!at) return
    at.closest('details')?.setAttribute('open', '')
    at.scrollIntoView({ block: 'center' })
    at.querySelector<HTMLElement>('input, textarea, select')?.focus({ preventScroll: true })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || uploads) return
    setError('')
    const empty = fields.find((f) => f.required && !row[f.name])
    if (empty) {
      setError(`One thing is missing: ${empty.label}`)
      return pointAt(empty.name)
    }
    const long = fields.find((f) => f.max && typeof row[f.name] === 'string' && row[f.name].length > f.max)
    if (long) {
      setError(`This is too long: ${long.label} Take out at least ${row[long.name].length - long.max!} letters.`)
      return pointAt(long.name)
    }
    const body: Partial<Row> = id === undefined ? { ...start, ...changes } : { ...changes }
    if (Object.keys(body).length === 0) return leave('Nothing to change')
    const ownSlug = Boolean(row.slug)
    if (of.list === 'episodes' && !ownSlug) body.slug = slugOf(row.title)
    const first = body.slug
    setBusy(true)
    let saved: Row
    try {
      for (let n = 2; ; n++) {
        try {
          saved = await save(of.list!, id, body)
          if (only) {
            setData(saved)
            setChanges({})
          }
          break
        } catch (problem) {
          // Two episodes with the same title: the second becomes its-title-2
          if (ownSlug || of.list !== 'episodes' || n > 20 || !(problem as Error).message.startsWith('Another one already has')) throw problem
          body.slug = `${first}-${n}`
        }
      }
      if (of.list === 'episodes' && body.published && !before!.published) {
        leave('Saved. Here is a poster to share!', `/flyer?episode=${saved.id}`)
      } else leave('Saved')
    } catch (problem) {
      const text = (problem as Error).message
      const field = fields.find((f) => f.name === text.match(/: (\w+)\.$/)?.[1])
      setError(field ? `Please look at this one again: ${field.label}` : text)
      if (field) pointAt(field.name)
    }
    setBusy(false)
  }
  function leave(note: string, to = `/${of.path}`) {
    say(note)
    if (only) return
    leaving.current = true
    navigate(to)
  }

  async function remove() {
    if (!(await ask({ title: `Delete “${of.title!(before as Row)}”?`, text: before!.signup ? 'It will be gone for ever, with the list of who is coming.' : 'It will be gone for ever.', yes: 'Delete it', no: 'Keep it' }))) return
    setBusy(true)
    try {
      await save(of.list!, id, { delete: true })
      leave('Deleted')
    } catch (problem) {
      setError((problem as Error).message)
    }
    setBusy(false)
  }

  const shared = { row, before, set: (more: Partial<Row>) => setChanges((old) => ({ ...old, ...more })), setBusy: (on: boolean) => setUploads((n) => n + (on ? 1 : -1)) }
  const published = of.list === 'episodes' && before.published
  return (
    <>
      <Back of={of} only={only} title={id === undefined ? `New ${of.one}` : of.title!(before as Row)} />
      {of.path === 'podcast' && <Podcast site={before} found={setData} />}
      <form ref={form} onSubmit={submit} onInvalidCapture={(e) => (e.target as HTMLElement).closest('details')?.setAttribute('open', '')} className="mt-8">
        <div className="grid gap-8">
          {of.fields!.map((field) => <FieldRow key={field.name} field={field} {...shared} />)}
        </div>
        {of.more && (
          <details className="mt-8 rounded-3xl border border-line">
            <summary className="cursor-pointer rounded-3xl p-5 text-lg font-bold hover:bg-tint">More choices <span className="font-normal text-slate">(you can skip these)</span></summary>
            <div className="grid gap-8 p-5 pt-3">{of.more.map((field) => <FieldRow key={field.name} field={field} {...shared} />)}</div>
          </details>
        )}
        {id !== undefined && !of.fixed && (
          <div className="mt-8 flex flex-wrap gap-3">
            {(of.list === 'episodes' || of.list === 'events') && <Link to={`/flyer?${of.one}=${id}`} className="pill border border-slate hover:bg-tint"><Image size={18} aria-hidden /> Make a flyer</Link>}
            <button type="button" onClick={remove} className="pill border border-slate hover:bg-tint"><Trash2 size={18} aria-hidden /> Delete this {of.one}</button>
          </div>
        )}
        <SaveBar error={error} busy={busy} uploading={uploads > 0} dirty={Object.keys(changes).length > 0}>
          {published ? <a href={asset(`episodes/${before.slug}/`)} target="_blank" rel="noreferrer" className="pill border border-slate hover:bg-tint">See it</a> : null}
          {of.list === 'events' && before.signup ? <Link to={`/events/${id}/guests`} className="pill border border-slate hover:bg-tint">Who is coming ({before.coming})</Link> : null}
        </SaveBar>
      </form>
    </>
  )
}

export function Back({ of, only, title }: { of: Section; only?: number; title?: string }) {
  if (only) return <Top of={of} />
  return (
    <>
      <Link to={`/${of.path}`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-slate max-md:hidden"><ArrowLeft size={20} aria-hidden /> {of.name}</Link>
      {title && <div className="flex items-center gap-4 md:mt-2"><Badge of={of} big /><h1 className="min-w-0 text-2xl leading-tight wrap-anywhere sm:text-4xl">{title}</h1></div>}
    </>
  )
}
