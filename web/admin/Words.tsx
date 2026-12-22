import { ChevronRight, RotateCcw } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { asset } from '../src/lib'
import originals from '../src/words.json'
import { rowsOf, save, useLoad, type Row } from './api'
import { say } from './ask'
import { OpenSite } from './Open'
import { Back, SaveBar, useKeepSafe } from './Edit'
import { LongText, PhotoField, Switch } from './fields'
import { section } from './sections'
import { Top, Waiting } from './Shell'

const area = section('words')
const original = (row: Row) => String((originals as Record<string, (string | undefined)[]>)[row.name]?.[3] ?? '')
/** Where to look at a group's words on the site */
const places: Record<string, string> = { 'About page': 'about/', 'Testimony form': 'testimony/', 'Prayer form': 'prayer/', 'The Journey form': 'journey/', Waitlist: 'waitlist/' }

export function Words() {
  const { data, error, reload } = useLoad(() => rowsOf('words'))
  const texts = data?.filter((w) => w.kind !== 'switch')
  const pages = texts && [...new Set(texts.map((w) => w.page as string))]
  return (
    <>
      <Top of={area} />
      {!pages ? <Waiting error={error} retry={reload} /> : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {pages.map((page) => (
            <li key={page}>
              <Link to={`/words/${encodeURIComponent(page)}`} className="flex min-h-20 items-center gap-3 rounded-3xl bg-tint p-5 transition-colors hover:bg-line/50">
                <span className="flex-1"><span className="block font-display text-xl font-bold">{page}</span><span className="text-slate">{texts!.filter((w) => w.page === page).length} things to change</span></span>
                <ChevronRight size={22} aria-hidden className="text-slate" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export function WordsOf() {
  const { page = '' } = useParams()
  const { data, setData, error: missing, reload } = useLoad(async () => {
    const [words, programmes] = await Promise.all([rowsOf('words'), rowsOf('programmes')])
    return { words: words.filter((w) => w.page === page && w.kind !== 'switch'), programmes }
  }, [page])
  const [changes, setChanges] = useState<Record<number, string>>({})
  const [uploads, setUploads] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useKeepSafe(Object.keys(changes).length > 0 || uploads > 0)
  const setPart = (on: boolean) => setUploads((n) => n + (on ? 1 : -1))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || uploads || !data) return
    setBusy(true)
    setError('')
    let words = data.words
    let left = changes
    try {
      for (const row of data.words.filter((w) => w.id in changes)) {
        const saved = await save('words', row.id, { value: changes[row.id] })
        words = words.map((w) => (w.id === row.id ? saved : w))
        const { [row.id]: _, ...others } = left
        left = others
      }
      say('Saved')
    } catch (problem) {
      setError((problem as Error).message)
    }
    setData({ ...data, words })
    setChanges(left)
    setBusy(false)
  }

  return (
    <>
      <Back of={area} title={page} />
      {!data ? <Waiting error={missing} retry={reload} /> : (
        <form onSubmit={submit} className="mt-8">
          <div className="grid gap-8">
            {data.words.map((row) => (
              // An empty box in the database means the original
              <Word key={row.id} row={row} programmes={data.programmes} value={changes[row.id] ?? (row.value || original(row))} change={(value) => setChanges((old) => ({ ...old, [row.id]: value }))} setBusy={setPart} />
            ))}
          </div>
          <SaveBar error={error} busy={busy} uploading={uploads > 0}>
            <a href={asset(places[page] ?? '')} target="_blank" rel="noreferrer" className="pill border border-slate hover:bg-tint">See the page</a>
          </SaveBar>
        </form>
      )}
    </>
  )
}

function Word({ row, programmes, value, change, setBusy }: { row: Row; programmes: Row[]; value: string; change: (value: string) => void; setBusy: (on: boolean) => void }) {
  const id = useId()
  const back = value !== original(row) && (
    <button type="button" onClick={() => change(original(row))} className="mt-1 inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-slate"><RotateCcw size={18} aria-hidden /> Put back the first one</button>
  )
  if (row.kind === 'photo') {
    return (
      <div role="group" aria-labelledby={id}>
        <p id={id} className="text-lg font-bold">{row.label}</p>
        <PhotoField field={{ name: row.name, label: row.label, kind: 'photo', required: true }} value={value} onChange={change} setBusy={setBusy} />
        {back}
      </div>
    )
  }
  // The opening screen plays an episode of this programme, so it has to be one that exists
  const programme = /^hero\.programme/.test(row.name)
  return (
    <div>
      <label htmlFor={id} className="text-lg font-bold">{row.label}</label>
      {programme ? (
        <select id={id} value={value} onChange={(e) => change(e.target.value)} className="field">
          {[...new Set([value, ...programmes.map((p) => p.name as string)])].map((name) => <option key={name}>{name}</option>)}
        </select>
      ) : <LongText id={id} required rows={1} maxLength={1000} value={value} onChange={(e) => change(e.target.value)} />}
      {back}
    </div>
  )
}

export function Switches() {
  const { data, setData, error, reload } = useLoad(() => rowsOf('words').then((rows) => rows.filter((w) => w.kind === 'switch' && w.name !== 'site.open')))
  async function change(row: Row, on: boolean) {
    const value = on ? 'on' : 'off'
    const put = (v: string) => setData((rows) => rows?.map((r) => (r.id === row.id ? { ...r, value: v } : r)))
    put(value)
    try {
      await save('words', row.id, { value })
      say(on ? 'It is on' : 'It is off')
    } catch (problem) {
      put(row.value)
      say((problem as Error).message)
    }
  }
  const home = (row: Row) => row.label.startsWith('Home: ')
  return (
    <>
      <Top of={section('switches')} />
      <OpenSite />
      {!data ? <Waiting error={error} retry={reload} /> : [['Pages', data.filter((r) => !home(r))] as const, ['Parts of the home page', data.filter(home)] as const].map(([title, rows]) => (
        <section key={title} className="mt-8">
          <h2 className="text-2xl">{title}</h2>
          <div className="mt-3 grid gap-2">
            {rows.map((row) => {
              const label = row.label.replace('Home: ', '')
              return <Switch key={row.id} label={label[0].toUpperCase() + label.slice(1)} on={(row.value || 'on') === 'on'} change={(on) => change(row, on)} />
            })}
          </div>
        </section>
      ))}
    </>
  )
}
