import { ArrowDown, ArrowUp, ChevronRight, RotateCcw } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { asset } from '../src/lib'
import originals from '../src/words.json'
import { rowsOf, save, useLoad, type Row } from './api'
import { say, sorry } from './ask'
import { OpenSite } from './Open'
import { Back, SaveBar, useKeepSafe } from './Edit'
import { LongText, PhotoField, Switch } from './fields'
import { section } from './sections'
import { Top, Waiting } from './Shell'

const area = section('words')
const original = (row: Row) => String((originals as Record<string, (string | undefined)[]>)[row.name]?.[3] ?? '')
/** How well two colours can be told apart, from 1 to 21. Text needs 4.5 */
function contrast(a: string, b: string) {
  const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
  const [dark, bright] = [light(a), light(b)].sort((x, y) => x - y)
  return (bright + 0.05) / (dark + 0.05)
}
/** Where to look at a group's words on the site */
const places: Record<string, string> = { 'About page': 'about/', 'Testimony form': 'testimony/', 'Prayer form': 'prayer/', 'The Journey form': 'journey/', Waitlist: 'waitlist/', Newsletter: 'waitlist/' }

export function Words() {
  const { data, error, reload } = useLoad(() => rowsOf('words'))
  const texts = data?.filter((w) => !['switch', 'order'].includes(w.kind))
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
    return { words: words.filter((w) => w.page === page && !['switch', 'order'].includes(w.kind)), programmes }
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
    const colour = (name: string) => {
      const row = data.words.find((w) => w.name === name)
      return row && (changes[row.id] ?? (row.value || original(row)))
    }
    const [main, dark] = [colour('look.main'), colour('look.dark')]
    if (main && dark && contrast(main, dark) < 4.5) return setError('These two colours look too much the same. Make the main one lighter, or the dark one darker.')
    if (dark && contrast(dark, '#ffffff') < 4.5) return setError('White words are hard to read on this dark colour. Make it darker.')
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
          <SaveBar error={error} busy={busy} uploading={uploads > 0} dirty={Object.keys(changes).length > 0}>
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
    <button type="button" onClick={() => change(original(row))} className="mt-1 inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-slate"><RotateCcw size={18} aria-hidden /> Use the old one again</button>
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
  if (row.kind === 'color') {
    return (
      <div>
        <label htmlFor={id} className="text-lg font-bold">{row.label}</label>
        <div className="mt-2 flex items-center gap-4">
          <input id={id} type="color" value={value} onChange={(e) => change(e.target.value)} className="h-16 w-28 cursor-pointer rounded-2xl border border-slate bg-card p-1.5" />
          <span className="text-lg tabular-nums">{value}</span>
        </div>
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
      ) : <LongText id={id} required={original(row) !== ''} rows={1} maxLength={1000} value={value} onChange={(e) => change(e.target.value)} />}
      {back}
    </div>
  )
}

/** Switches one word on or off, and puts it back when that did not work */
async function flip(row: Row, on: boolean, put: (value: string) => void) {
  put(on ? 'on' : 'off')
  try {
    await save('words', row.id, { value: on ? 'on' : 'off' })
    say(on ? 'It is on' : 'It is off')
  } catch (problem) {
    put(row.value)
    sorry((problem as Error).message)
  }
}

/** One switch on the page it is about */
export function OneSwitch({ name, label, hint }: { name: string; label: string; hint: string }) {
  const { data: row, setData } = useLoad(() => rowsOf('words').then((rows) => rows.find((w) => w.name === name)))
  return row ? <Switch label={label} hint={hint} on={(row.value || 'on') === 'on'} change={(on) => flip(row, on, (value) => setData({ ...row, value }))} /> : null
}

export function Switches() {
  const { data, setData, error, reload } = useLoad(() => rowsOf('words').then((rows) => rows.filter((w) => ['switch', 'order'].includes(w.kind) && w.name !== 'site.open')))
  const [moving, setMoving] = useState(false)
  const put = (row: Row) => (value: string) => setData((rows) => rows?.map((r) => (r.id === row.id ? { ...r, value } : r)))
  const one = (row: Row, label = row.label) => <Switch label={label} on={(row.value || original(row)) === 'on'} change={(on) => flip(row, on, put(row))} />
  const order = data?.find((r) => r.kind === 'order')
  const parts = order ? [...new Set([...(order.value || original(order)).split(','), ...original(order).split(',')])] : []

  async function move(at: number, by: number) {
    if (moving) return
    const next = [...parts]
    next.splice(at + by, 0, ...next.splice(at, 1))
    setMoving(true)
    put(order!)(next.join())
    try {
      await save('words', order!.id, { value: next.join() })
      say('Moved')
    } catch (problem) {
      put(order!)(order!.value)
      sorry((problem as Error).message)
    }
    setMoving(false)
  }

  const alerts = ['feature.push', 'send.reminders', 'feature.banner']
  return (
    <>
      <Top of={section('switches')} />
      <OpenSite />
      {!data ? <Waiting error={error} retry={reload} /> : (
        <>
          <section className="mt-8">
            <h2 className="text-2xl">Pages</h2>
            <div className="mt-3 grid gap-2">{data.filter((r) => r.name.startsWith('feature.') && !alerts.includes(r.name)).map((row) => <div key={row.id}>{one(row)}</div>)}</div>
          </section>
          <section className="mt-8">
            <h2 className="text-2xl">Messages to people</h2>
            <div className="mt-3 grid gap-2">{data.filter((r) => alerts.includes(r.name)).map((row) => <div key={row.id}>{one(row)}</div>)}</div>
            <Link to={`/words/${encodeURIComponent('Message at the top')}`} className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Change what the message says</Link>
          </section>
          <section className="mt-8">
            <h2 className="text-2xl">Parts of the home page</h2>
            <p className="text-slate">The arrows change the order. Phones leave out some parts, to keep the page short.</p>
            <ul className="mt-3 grid gap-2">
              {parts.map((name, i) => {
                const row = data.find((r) => r.name === `show.${name}`)
                const plain = row?.label.replace('Home: ', '') ?? (name === 'waitlist' ? 'waitlist or newsletter' : name) // events and waitlist follow their own page
                const label = plain[0].toUpperCase() + plain.slice(1)
                return (
                  <li key={name} className="flex items-center gap-1">
                    <div className="min-w-0 flex-1">{row ? one(row, label) : <p className="flex min-h-16 items-center rounded-2xl bg-tint px-4 text-lg font-bold">{label}</p>}</div>
                    {([[-1, 'up', ArrowUp, i === 0], [1, 'down', ArrowDown, i === parts.length - 1]] as const).map(([by, way, Arrow, end]) => (
                      <button key={way} type="button" onClick={() => !end && move(i, by)} aria-disabled={end} aria-label={`Move ${label} ${way}`} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-tint aria-disabled:opacity-25"><Arrow size={20} aria-hidden /></button>
                    ))}
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}
    </>
  )
}
