import { FileAudio, ImagePlus, Scissors, Plus, Trash2 } from 'lucide-react'
import { lazy, Suspense, useEffect, useId, useState, type ReactNode } from 'react'
import { brandName, type Brand } from '../src/components/BrandLogo'
import { asset, clock } from '../src/lib'
import { niceDate, rowsOf, stationNow, upload, useLoad, type Row } from './api'
import { trackDetails } from './mix'
import type { Field } from './sections'

const Studio = lazy(() => import('./Studio')) // with its MP3 maker, only for who edits

/** What a file box takes. Tablets hide some of them when only audio/* is named */
export const sounds = 'audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.oga,.opus,.webm,.mp4,.aif,.aiff'

type Props = {
  field: Field
  /** What the row looks like with the changes so far */
  row: Partial<Row>
  set: (changes: Partial<Row>) => void
  /** Something is uploading: saving has to wait */
  setBusy: (busy: boolean) => void
}

const ours = {
  square: ['journey', 'testimony', 'prayer', 'bible', 'station'],
  free: ['photos/singer.webp', 'photos/stage-mic.webp', 'photos/praying.webp', 'photos/mic-mono.webp', 'megaphone.webp', 'idanre-tall.avif', 'idanre-wide.avif'],
}
/** Covers that came with the site are only a name */
export const pictureUrl = (value: string) => asset(/[./]/.test(value) ? value : `covers/${value}.webp`)

/** Big photos from a phone would make the site slow, so they are made smaller here, before they are sent */
async function prepare(file: File, { square, least = 0 }: Field) {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('We cannot open this picture. Use a JPG, PNG or WebP.')
  })
  const short = Math.min(image.width, image.height)
  if (short < least) throw new Error(`This picture is too small. It has to be at least ${least} pixels wide and tall.`)
  const [w, h] = square ? [short, short] : [image.width, image.height]
  const scale = Math.min(1, 2000 / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const draw = canvas.getContext('2d')!
  if (square) {
    draw.fillStyle = '#fff' // a JPG has no see-through parts
    draw.fillRect(0, 0, canvas.width, canvas.height)
  }
  draw.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, square ? 'image/jpeg' : 'image/webp', 0.85))
  if (!blob) throw new Error('We could not read this picture. Try another one.')
  return blob
}

/** How many seconds a recording lasts */
const lengthOf = (url: string) =>
  new Promise<number>((done, fail) => {
    const audio = new Audio()
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => (Number.isFinite(audio.duration) ? done(Math.max(1, Math.round(audio.duration))) : fail(new Error('We cannot tell how long this recording is. Save it as an MP3 and try again.')))
    audio.onerror = () => fail(new Error('We cannot play this recording. Use an MP3 or M4A.'))
    audio.src = url
  })

/** Choose or drop a file, then watch it go up */
function FileBox({ accept, icon, text, send, setBusy, describedBy }: { accept: string; icon: ReactNode; text: string; send: (file: File, progress: (part: number) => void) => Promise<void>; setBusy: Props['setBusy']; describedBy?: string }) {
  const [part, setPart] = useState<number>()
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)

  async function take(file?: File) {
    if (!file || part !== undefined) return
    setError('')
    setPart(0)
    setBusy(true)
    try {
      await send(file, setPart)
    } catch (problem) {
      setError((problem as Error).message)
    }
    setPart(undefined)
    setBusy(false)
  }

  return (
    <div className="min-w-0 flex-1">
      <label
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          take(e.dataTransfer.files[0])
        }}
        className={`relative flex min-h-24 cursor-pointer items-center justify-center gap-3 overflow-hidden rounded-2xl border-2 border-dashed p-4 text-center text-lg font-semibold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-(--focus) ${over ? 'border-fg bg-amber text-ink' : 'border-slate bg-tint hover:bg-line/50'}`}
      >
        {part !== undefined && <span aria-hidden className="absolute inset-y-0 left-0 w-full origin-left bg-amber/60 transition-transform" style={{ transform: `scaleX(${part})` }} />}
        <span className="relative flex items-center gap-3">{icon} <span role={part === undefined ? undefined : 'status'}>{part === undefined ? text : part < 1 ? `Working… ${Math.floor(part * 100)}%` : 'Nearly there…'}</span></span>
        <input
          type="file"
          accept={accept}
          aria-describedby={describedBy}
          className="sr-only"
          onChange={(e) => {
            take(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </label>
      <p role="alert" className="mt-2 font-semibold empty:hidden">{error}</p>
    </div>
  )
}

/** For files that are already somewhere on the internet */
function PasteLink({ label, take }: { label: string; take: (url: string) => Promise<void> | void }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  async function use() {
    setError('')
    if (!/^https?:\/\/\S+$/.test(url.trim())) return setError('A link starts with https://')
    try {
      await take(url.trim())
      setUrl('')
    } catch (problem) {
      setError((problem as Error).message)
    }
  }
  return (
    <div className="mt-3">
      <label className="text-slate">
        {label}
        <input
          value={url}
          inputMode="url"
          placeholder="https://"
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault() // would save the whole page
              use()
            }
          }}
          className="field"
        />
      </label>
      <button type="button" onClick={use} className="pill mt-2 border border-slate hover:bg-tint">Use this link</button>
      <p role="alert" className="mt-2 font-semibold empty:hidden">{error}</p>
    </div>
  )
}

export function PhotoField({ field, value, onChange, setBusy }: { field: Field; value: string; onChange: (value: string) => void; setBusy: Props['setBusy'] }) {
  return (
    <div className="mt-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        {value && <img src={pictureUrl(value)} alt="The picture it has now" className={`w-40 shrink-0 rounded-2xl bg-line object-cover ${field.square ? 'aspect-square' : 'max-h-52'}`} />}
        <FileBox
          accept="image/jpeg,image/png,image/webp"
          icon={<ImagePlus size={26} aria-hidden />}
          text={value ? 'Choose another picture' : 'Choose a picture'}
          setBusy={setBusy}
          send={async (file, progress) => onChange(await upload(await prepare(file, field), file.name, progress))}
        />
      </div>
      <details className="mt-3">
        <summary className="inline-block min-h-11 cursor-pointer py-2 font-semibold text-slate">Other ways to choose</summary>
        {!field.least && (
          <ul className="mt-1 flex flex-wrap gap-2">
            {ours[field.square ? 'square' : 'free'].map((name) => (
              <li key={name}>
                <button type="button" onClick={() => onChange(name)} aria-pressed={value === name} aria-label={`Use our picture ${name.replace(/.*\/|\..*/g, '')}`} className="block cursor-pointer rounded-xl aria-pressed:outline-4 aria-pressed:outline-amber">
                  <img src={pictureUrl(name)} alt="" loading="lazy" className="size-20 rounded-xl bg-line object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <PasteLink label="Or paste the link of a picture" take={onChange} />
        {value && !field.required && <button type="button" onClick={() => onChange('')} className="pill mt-2 border border-slate hover:bg-tint"><Trash2 size={18} aria-hidden /> Use no picture</button>}
      </details>
    </div>
  )
}

function AudioField({ field, row, set, setBusy }: Props) {
  const [editing, setEditing] = useState<{ file: File; done: (made?: File) => void }>()
  const [sent, setSent] = useState(false)
  const edit = (file: File) =>
    new Promise<File | undefined>((done) => setEditing({ file, done })).finally(() => setEditing(undefined))

  async function send(file: File, progress: (part: number) => void) {
    // Browsers do not agree on what to call an M4A
    const type = { mp3: 'audio/mpeg', m4a: 'audio/mp4', mpeg: 'audio/mpeg', mp4: 'audio/mp4', 'x-m4a': 'audio/mp4' }[file.name.match(/\.(mp3|m4a)$/i)?.[1].toLowerCase() ?? file.type.replace('audio/', '')]
    let sending = progress
    let recording = file
    if (!type) { // phones and podcast apps do not play the others, or they are too big
      const { toMp3 } = await import('./mp3')
      recording = await toMp3(file, (part) => progress(part / 2))
      sending = (part) => progress(0.5 + part / 2)
    }
    const local = URL.createObjectURL(recording)
    try {
      const seconds = await lengthOf(local)
      set({ audio: await upload(new Blob([recording], { type: type ?? recording.type }), recording.name, sending), bytes: recording.size, seconds, ...(field.names && !row.name && trackDetails(file.name)) })
      setSent(true)
    } finally {
      URL.revokeObjectURL(local)
    }
  }
  async function editFirst(file: File, progress: (part: number) => void) {
    const made = await edit(file)
    if (made) await send(made, progress)
  }
  async function editThis() {
    const answer = await fetch(asset(row.audio)).catch(() => undefined)
    if (!answer?.ok) throw new Error('We could not get the recording back from the storage. Choose the file on your device instead.')
    return new File([await answer.blob()], row.audio.split('/').at(-1))
  }
  return (
    <div className="mt-2">
      {row.audio && (
        <div className="mb-3 rounded-2xl bg-tint p-4">
          <audio controls preload="metadata" src={asset(row.audio)} className="w-full" />
          <p className="mt-2 text-slate">{sent && <strong className="text-fg">It is here. Press Save to keep it. </strong>}It lasts {clock(row.seconds ?? 0)}. Press play to check it is the right one.</p>
        </div>
      )}
      <FileBox
        accept={sounds}
        icon={<FileAudio size={26} aria-hidden />}
        text={row.audio ? 'Choose another recording' : 'Choose a recording'}
        describedBy="recording-hint"
        setBusy={setBusy}
        send={send}
      />
      {field.editor && (
        <div className="mt-3">
          <FileBox accept={sounds} icon={<Scissors size={26} aria-hidden />} text="Edit a recording first: cut it, add music" setBusy={setBusy} send={editFirst} />
          {row.audio && <EditThis get={editThis} edit={editFirst} setBusy={setBusy} />}
        </div>
      )}
      {editing && <Suspense><Studio {...editing} /></Suspense>}
      <p id="recording-hint" className="mt-2 text-slate">MP3, M4A, WAV, FLAC, OGG and more. What phones cannot play becomes an MP3 by itself. Keep this page open until it is finished.</p>
      <details className="mt-3">
        <summary className="inline-block min-h-11 cursor-pointer py-2 font-semibold text-slate">It is already on the internet</summary>
        {/* The podcast feed needs the size, and only an uploaded file tells it */}
        <PasteLink label="Paste the link of the recording. It plays on the site, but podcast apps only get recordings you upload here." take={async (url) => set({ audio: url, seconds: await lengthOf(url), bytes: 0 })} />
      </details>
    </div>
  )
}

/** Opens the recording an episode already has in the editor */
function EditThis({ get, edit, setBusy }: { get: () => Promise<File>; edit: (file: File, progress: (part: number) => void) => Promise<void>; setBusy: Props['setBusy'] }) {
  const [part, setPart] = useState<number>()
  const [error, setError] = useState('')
  async function start() {
    if (part !== undefined) return
    setError('')
    setPart(0)
    setBusy(true)
    try {
      await edit(await get(), setPart)
    } catch (problem) {
      setError((problem as Error).message)
    }
    setPart(undefined)
    setBusy(false)
  }
  return (
    <>
      <button type="button" onClick={start} aria-disabled={part !== undefined} className="pill mt-3 border border-slate hover:bg-tint"><Scissors size={18} aria-hidden /> {part === undefined ? 'Edit the one it has now' : part ? `Sending… ${Math.round(part * 100)}%` : 'One moment…'}</button>
      <p role="alert" className="mt-2 font-semibold empty:hidden">{error}</p>
    </>
  )
}

function ProgrammeField({ field, row, set }: Props) {
  const { data, error } = useLoad(() => rowsOf('programmes'))
  return (
    <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {error && <p role="alert">{error}</p>}
      {data?.map((p) => (
        <label key={p.id} className="cursor-pointer rounded-2xl p-2 transition-colors hover:bg-tint has-checked:bg-amber has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-(--focus)">
          <input type="radio" name={field.name} required checked={row.programme_id === p.id} onChange={() => set({ programme_id: p.id })} className="sr-only" />
          <img src={pictureUrl(p.cover)} alt="" className="aspect-square w-full rounded-xl bg-line object-cover" />
          <span className="mt-1.5 block text-center leading-tight font-semibold">{p.name}{!p.active && ' (off)'}</span>
        </label>
      ))}
    </div>
  )
}

function EpisodeField({ field, row, set, id }: Props & { id: string }) {
  const { data } = useLoad(() => rowsOf('episodes'))
  return (
    <select id={id} value={row[field.name] ?? ''} onChange={(e) => set({ [field.name]: e.target.value ? Number(e.target.value) : null })} className="field">
      <option value="">No episode</option>
      {data?.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
      {!data && row[field.name] && <option value={row[field.name]}>…</option>}
    </select>
  )
}

/** Not yet, now, or on a day. now is empty while it was out already, so saving does not move its date. */
function WhenField({ row, set, before }: Props & { before: Partial<Row> }) {
  const now = stationNow()
  const wasOut = Boolean(before.published && before.published_at?.slice(0, 16) <= now)
  const [choice, setChoice] = useState(!row.published ? 'not yet' : row.published_at?.slice(0, 16) > now ? 'later' : 'now')
  const options = [
    ['now', wasOut ? 'It is on the site' : 'Right now', wasOut ? `Since ${niceDate(before.published_at)}` : 'As soon as you press Save'],
    ['later', 'On a day I choose', 'It comes out by itself'],
    ['not yet', 'Not yet', 'Only you can see it'],
  ]
  function choose(next: string) {
    setChoice(next)
    if (next === 'now') set({ published: 1, published_at: wasOut ? before.published_at : now })
    else if (next === 'not yet') set({ published: 0 })
    else set({ published: 1, published_at: row.published_at?.slice(0, 16) > now ? row.published_at : '' })
  }
  return (
    <>
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        {options.map(([value, title, text]) => (
          <label key={value} className="cursor-pointer rounded-2xl border-2 border-line p-4 transition-colors hover:bg-tint has-checked:border-amber has-checked:bg-amber has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-(--focus)">
            <input type="radio" name="when" checked={choice === value} onChange={() => choose(value)} className="sr-only" />
            <span className="block text-lg font-bold">{title}</span>{text}
          </label>
        ))}
      </div>
      {choice === 'later' && (
        <label className="mt-3 block font-semibold">
          Which day and time? <span className="font-normal text-slate">(Nigerian time)</span>
          <input type="datetime-local" required min={now.replace(' ', 'T')} value={row.published_at?.replace(' ', 'T').slice(0, 16) ?? ''} onChange={(e) => set({ published_at: e.target.value })} className="field" />
        </label>
      )}
    </>
  )
}

function PeopleField({ row, set, setBusy }: Props) {
  const people: { name: string; role: string; photo?: string }[] = row.people ?? []
  const change = (i: number, changes: object) => set({ people: people.map((p, at) => (at === i ? { ...p, ...changes } : p)) })
  return (
    <div className="mt-2 grid gap-4">
      {people.map((person, i) => (
        <fieldset key={i} className="rounded-2xl bg-tint p-4">
          <legend className="sr-only">Person {i + 1}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>Name<input required maxLength={100} value={person.name} onChange={(e) => change(i, { name: e.target.value })} className="field" /></label>
            <label>What do they do?<input maxLength={150} value={person.role} onChange={(e) => change(i, { role: e.target.value })} className="field" /></label>
          </div>
          <PhotoField field={{ name: 'photo', label: 'Photo', kind: 'photo' }} value={person.photo ?? ''} onChange={(photo) => change(i, { photo })} setBusy={setBusy} />
          <button type="button" onClick={() => set({ people: people.filter((_, at) => at !== i) })} className="pill mt-2 border border-slate hover:bg-line/50"><Trash2 size={18} aria-hidden /> Take {person.name || 'this person'} off</button>
        </fieldset>
      ))}
      <button type="button" onClick={() => set({ people: [...people, { name: '', role: '' }] })} className="pill justify-self-start border border-slate hover:bg-tint"><Plus size={20} aria-hidden /> Add a person</button>
    </div>
  )
}

function LinksField({ row, set }: Props) {
  return (
    <div className="mt-2 grid gap-3">
      {(['spotify', 'applepodcasts', 'amazonmusic', 'youtube'] as Brand[]).map((brand) => (
        <label key={brand}>
          {brandName(brand)}
          <input
            type="url"
            placeholder="https://"
            value={row.links?.[brand] ?? ''}
            onChange={(e) => {
              const { [brand]: _, ...others } = row.links ?? {}
              set({ links: e.target.value ? { ...others, [brand]: e.target.value } : others })
            }}
            className="field"
          />
        </label>
      ))}
    </div>
  )
}

/** Grows with what is written in it */
export function LongText({ value, ...rest }: React.ComponentProps<'textarea'>) {
  return <textarea rows={3} value={value} {...rest} className="field field-sizing-content max-h-96 min-h-24" />
}

/** A number as people write it, 0803 123 4567 or +234 803..., becomes the 234803... that WhatsApp links need */
export const phoneDigits = (text: string) => text.replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '234')

function PhoneField({ field, row, set, id, hint }: Props & { id: string; hint?: string }) {
  const [text, setText] = useState<string>(row[field.name] ? `+${row[field.name]}` : '')
  const digits = phoneDigits(text)
  useEffect(() => {
    if (digits !== (row[field.name] ?? '')) set({ [field.name]: digits })
  }, [digits])
  return (
    <>
      <input id={id} type="tel" aria-describedby={hint} placeholder="0803 123 4567" value={text} onChange={(e) => setText(e.target.value)} className="field" />
      {digits && text !== `+${digits}` && <p className="mt-1.5 text-slate">We save it as +{digits}</p>}
    </>
  )
}

/** One question of a form, with the right thing to answer it */
export function FieldRow(props: Props & { before: Partial<Row> }) {
  const { field, row, set, before } = props
  const id = useId()
  const hint = field.hint ? `${id}-hint` : undefined
  const value = row[field.name] ?? ''
  const shared = { id, required: field.required, maxLength: field.max, 'aria-describedby': hint, value, onChange: (e: { target: { value: string } }) => set({ [field.name]: e.target.value }) }

  if (field.kind === 'yes' || field.kind === 'tell') {
    // Once an episode is out, the email has gone or never will
    if (field.kind === 'tell' && before.published && before.published_at?.slice(0, 16) <= stationNow()) return null
    // Events: only those that people can sign up for
    if (field.kind === 'tell' && 'signup' in row && !row.signup) return null
    const on = field.kind === 'tell' ? !row.announced : Boolean(value)
    return (
      <div data-field={field.name}>
        <Switch label={field.label} on={on} hint={field.hint} change={(next) => set({ [field.name]: field.kind === 'tell' ? !next : next })} />
      </div>
    )
  }

  // These hold several buttons, so they are a group with a name instead of one box with a label
  const group = { photo: true, audio: true, programme: true, when: true, people: true, links: true }[field.kind as string]
  const control =
    field.kind === 'photo' ? <PhotoField field={field} value={value} onChange={(photo) => set({ [field.name]: photo })} setBusy={props.setBusy} />
    : field.kind === 'audio' ? <AudioField {...props} />
    : field.kind === 'programme' ? <ProgrammeField {...props} />
    : field.kind === 'when' ? <WhenField {...props} />
    : field.kind === 'people' ? <PeopleField {...props} />
    : field.kind === 'links' ? <LinksField {...props} />
    : field.kind === 'episode' ? <EpisodeField {...props} id={id} />
    : field.kind === 'phone' ? <PhoneField {...props} id={id} hint={hint} />
    : field.kind === 'long' ? <LongText {...shared} />
    : field.kind === 'day' ? <input {...shared} maxLength={undefined} type="date" onChange={(e) => set({ [field.name]: e.target.value || (field.required ? '' : null) })} className="field" />
    : <input {...shared} type={{ link: 'url', email: 'email' }[field.kind as string] ?? 'text'} placeholder={field.kind === 'link' ? 'https://' : undefined} className="field" />
  const title = <>{field.label}{!field.required && !['when', 'people', 'links'].includes(field.kind) && <span className="font-normal text-slate"> (you can skip this)</span>}</>
  return (
    <div data-field={field.name} role={group ? 'group' : undefined} aria-labelledby={group ? `${id}-title` : undefined} aria-describedby={group ? hint : undefined}>
      {group ? <p id={`${id}-title`} className="text-lg font-bold">{title}</p> : <label htmlFor={id} className="text-lg font-bold">{title}</label>}
      {field.hint && <p id={hint} className="mt-0.5 text-pretty text-slate">{field.hint}</p>}
      {control}
    </div>
  )
}

export function Switch({ label, hint, on, change }: { label: string; hint?: string; on: boolean; change: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => change(!on)} className="flex min-h-16 w-full cursor-pointer items-center gap-4 rounded-2xl bg-tint px-4 py-3 text-left transition-colors hover:bg-line/50">
      <span className="flex-1"><span className="block text-lg leading-snug font-bold">{label}</span>{hint && <span className="text-slate">{hint}</span>}</span>
      <span aria-hidden className="w-7 text-right font-semibold text-slate">{on ? 'On' : 'Off'}</span>
      <span aria-hidden className={`flex h-9 w-15 shrink-0 rounded-full p-1 transition-colors ${on ? 'bg-[#15803d]' : 'bg-slate'}`}>
        <span className={`size-7 rounded-full bg-white shadow transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${on ? 'translate-x-6' : ''}`} />
      </span>
    </button>
  )
}
