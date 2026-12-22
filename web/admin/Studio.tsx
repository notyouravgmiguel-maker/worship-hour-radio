import { Music2, Play, Scissors, Sparkles, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { createMp3Encoder } from 'wasm-media-encoders'
import { asset, clock } from '../src/lib'
import { rowsOf } from './api'
import { ask } from './ask'
import { lasts, loudness, pieces, quiet, render, suggest, type Changes, type Music, type Piece, type Sound } from './mix'

// Enough for speech and songs in an MP3, and a third less memory than a CD
const RATE = 32000
// shortcut: the whole recording is in the memory, an hour is about 900 MB. Longer ones need a program that works in parts.
const LONGEST = 3600

async function decode(data: ArrayBuffer): Promise<Sound> {
  const sound = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(data).catch(() => {
    throw new Error('We cannot open this sound. Use an MP3, M4A or WAV.')
  })
  return { rate: RATE, channels: Array.from({ length: Math.min(2, sound.numberOfChannels) }, (_, i) => sound.getChannelData(i)) }
}
const breathe = () => new Promise((go) => setTimeout(go))

type Track = { id: number; name: string; get: () => Promise<ArrayBuffer> }

/** A small sound editor: takes the quiet off the ends, cuts parts out, and plays music in the breaks. Gives an MP3 back, or nothing. */
export default function Studio({ file, done }: { file: File; done: (made?: File) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const player = useRef<HTMLAudioElement>(null)
  const speaker = useRef<{ context: AudioContext; source?: AudioBufferSourceNode }>(null)
  const loaded = useRef(new Map<number, Sound>())
  const stopped = useRef(false)
  const [url, setUrl] = useState<string>()
  const [voice, setVoice] = useState<Sound>()
  const [tracks, setTracks] = useState<Track[]>([])
  const [track, setTrack] = useState(0)
  const [changes, setChanges] = useState<Changes>({ start: 0, end: 0, cuts: [], music: [] })
  const [cutFrom, setCutFrom] = useState<number>()
  const [time, setTime] = useState(0)
  const [making, setMaking] = useState<number>()
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  const length = voice ? voice.channels[0].length / voice.rate : 0
  const levels = useMemo(() => voice && loudness(voice), [voice])
  const pauses = useMemo(() => (levels ? quiet(levels).filter((p) => p.from > 5 && p.to < length - 5).sort((a, b) => b.to - b.from - (a.to - a.from)).slice(0, 8).sort((a, b) => a.from - b.from) : []), [levels])
  const list = pieces(changes)
  const changed = changes.start > 0 || changes.end < length || changes.cuts.length > 0 || changes.music.length > 0

  useEffect(() => {
    dialog.current?.showModal()
    document.documentElement.style.overflow = 'hidden' // one scrollbar, not two
    stopped.current = false
    const address = URL.createObjectURL(file)
    setUrl(address)
    ;(async () => {
      const seconds = await new Promise<number>((ok) => {
        const probe = new Audio(address)
        probe.onloadedmetadata = () => ok(probe.duration)
        probe.onerror = () => ok(0) // decoding says what is wrong
      })
      if (seconds > LONGEST) throw new Error('This recording is longer than an hour, too big to edit here. Cut it in Dolby On, then choose it under “Choose a recording”.')
      const sound = await decode(await file.arrayBuffer())
      setVoice(sound)
      setChanges({ start: 0, end: sound.channels[0].length / RATE, cuts: [], music: [] })
    })().catch((problem: Error) => setError(problem.message))
    rowsOf('tracks').then((rows) => {
      setTracks((old) => [...rows.map((r) => ({ id: r.id, name: r.name as string, get: () => fetch(asset(r.audio)).then((a) => (a.ok ? a.arrayBuffer() : Promise.reject())) })), ...old])
      setTrack((old) => old || (rows[0]?.id ?? 0))
    }, () => setNote('We could not get your music list. You can still use music from this device.'))
    return () => {
      stopped.current = true
      document.documentElement.style.overflow = ''
      URL.revokeObjectURL(address)
      speaker.current?.context.close()
      speaker.current = null
    }
  }, [])

  const add = (at: number[], id = track) => setChanges((old) => ({ ...old, music: [...old.music, ...at.map((t, i) => ({ id: Date.now() + i, at: t, track: id, seconds: 10, loud: 0.8 }))] }))
  const alter = (id: number, more: Partial<Music>) => setChanges((old) => ({ ...old, music: old.music.map((m) => (m.id === id ? { ...m, ...more } : m)) }))
  const here = () => player.current?.currentTime ?? 0
  const seek = (to: number) => {
    if (player.current) player.current.currentTime = Math.max(0, Math.min(length, to))
  }

  /** Gets the music that is used, once */
  async function sounds(used: Piece[]) {
    for (const p of used) {
      if (p.kind !== 'music' || loaded.current.has(p.music.track)) continue
      const wanted = tracks.find((t) => t.id === p.music.track)!
      const data = await wanted.get().catch(() => {
        throw new Error(`We could not get the music “${wanted.name}”.`)
      })
      loaded.current.set(wanted.id, await decode(data))
    }
    return loaded.current
  }

  /** Plays a change with four seconds before and after it */
  async function hear(at: number) {
    setError('')
    player.current?.pause()
    speaker.current ??= { context: new AudioContext({ sampleRate: RATE }) }
    const { context, source: old } = speaker.current
    old?.stop()
    context.resume()
    const [before, piece, after] = [list[at - 1], list[at], list[at + 1]]
    const some = [
      ...(before?.kind === 'voice' ? [{ ...before, from: Math.max(before.from, before.to - 4) }] : []),
      ...(piece.kind === 'music' ? [piece] : [{ ...piece, to: Math.min(piece.to, piece.from + 4) }]),
      ...(piece.kind === 'music' && after?.kind === 'voice' ? [{ ...after, to: Math.min(after.to, after.from + 4) }] : []),
    ]
    try {
      const chunks = [...render(some, voice!, await sounds(some))]
      const buffer = context.createBuffer(chunks[0].length, chunks.reduce((n, c) => n + c[0].length, 0), RATE)
      let offset = 0
      for (const chunk of chunks) {
        chunk.forEach((data, c) => buffer.copyToChannel(data, c, offset))
        offset += chunk[0].length
      }
      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(context.destination)
      source.start()
      speaker.current = { context, source }
    } catch (problem) {
      setError((problem as Error).message)
    }
  }

  async function make() {
    if (making !== undefined || !voice) return
    if (!changed && /\.(mp3|m4a)$/i.test(file.name)) return done(file)
    if (list.length === 0) return setError('Everything is cut out. Leave something to hear.')
    setError('')
    setMaking(0)
    player.current?.pause()
    speaker.current?.source?.stop()
    try {
      const total = lasts(list)
      const encoder = await createMp3Encoder()
      const parts: Uint8Array<ArrayBuffer>[] = []
      let ready = 0
      for (const chunk of render(list, voice, await sounds(list))) {
        if (stopped.current) return
        if (ready === 0) encoder.configure({ sampleRate: RATE, channels: chunk.length as 1 | 2, bitrate: chunk.length === 2 ? 128 : 96 })
        parts.push(new Uint8Array(encoder.encode(chunk))) // a copy: the encoder uses its memory again
        ready += chunk[0].length / RATE
        setMaking(ready / total)
        await breathe()
      }
      parts.push(new Uint8Array(encoder.finalize()))
      done(new File(parts, `${file.name.replace(/\.\w+$/, '')}.mp3`, { type: 'audio/mpeg' }))
    } catch (problem) {
      setError((problem as Error).message)
      setMaking(undefined)
    }
  }

  async function close() {
    if ((!changed && making === undefined) || (await ask({ title: 'Stop editing?', text: 'What you changed in this recording will be lost.', yes: 'Stop', no: 'Go on' }))) done()
  }

  const rows: { key: string; at: number; what: ReactNode; undo: () => void; hear?: () => void }[] = [
    ...(changes.start > 0 ? [{ key: 'start', at: 0, what: `Starts at ${clock(changes.start)}`, undo: () => setChanges({ ...changes, start: 0 }), hear: () => hear(list.findIndex((p) => p.kind === 'voice')) }] : []),
    ...(changes.end < length ? [{ key: 'end', at: length + 1, what: `Ends at ${clock(changes.end)}`, undo: () => setChanges({ ...changes, end: length }) }] : []),
    ...changes.cuts.map((cut, i) => {
      const next = list.findIndex((p) => p.kind === 'voice' && Math.abs(p.from - cut.to) < 0.01)
      return { key: `cut ${cut.from} ${cut.to}`, at: cut.from, what: `Cut out: ${clock(cut.from)} to ${clock(cut.to)}`, undo: () => setChanges({ ...changes, cuts: changes.cuts.filter((_, n) => n !== i) }), hear: next < 0 ? undefined : () => hear(next) }
    }),
    ...changes.music.map((m) => ({
      key: `music ${m.id}`,
      at: m.at,
      undo: () => setChanges({ ...changes, music: changes.music.filter((x) => x !== m) }),
      hear: () => hear(list.findIndex((p) => p.kind === 'music' && p.music.id === m.id)),
      what: (
        <>
          Music {m.at <= changes.start ? 'at the start' : m.at >= changes.end ? 'at the end' : `at ${clock(m.at)}`}
          <span className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <select aria-label="Which music" value={m.track} onChange={(e) => alter(m.id, { track: Number(e.target.value) })} className="field mt-0 min-w-0">{tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
            <select aria-label="How long" value={m.seconds} onChange={(e) => alter(m.id, { seconds: Number(e.target.value) })} className="field mt-0">{[5, 10, 15, 20, 30, 60].map((s) => <option key={s} value={s}>{s} seconds</option>)}</select>
            <select aria-label="How loud" value={m.loud} onChange={(e) => alter(m.id, { loud: Number(e.target.value) })} className="field mt-0"><option value={0.4}>Soft</option><option value={0.8}>Normal</option><option value={1.2}>Loud</option></select>
          </span>
        </>
      ),
    })),
  ].sort((a, b) => a.at - b.at)

  const button = 'pill border border-slate hover:bg-tint aria-disabled:opacity-50'
  const card = 'mt-6 rounded-3xl border border-line p-4 sm:p-6'
  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby="studio"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-page text-fg"
    >
      <div className="mx-auto max-w-3xl px-4 pt-[calc(1rem+env(safe-area-inset-top))] sm:px-8">
        <div className="flex items-center gap-3">
          <h2 id="studio" className="flex-1 text-3xl">Edit the recording</h2>
          <button type="button" onClick={close} aria-label="Close the editor" className="grid size-12 cursor-pointer place-items-center rounded-full bg-tint"><X aria-hidden /></button>
        </div>
        {!voice ? <p role="status" className="mt-8 text-lg text-slate">{error ? '' : 'Opening your recording. A long one can take a minute…'}</p> : (
          <>
            <section className="mt-5 rounded-3xl bg-tint p-4 sm:p-6">
              <Wave levels={levels!} length={length} changes={changes} cutFrom={cutFrom} time={time} seek={seek} />
              <audio ref={player} src={url} controls onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onSeeking={(e) => setTime(e.currentTarget.currentTime)} onPlay={() => speaker.current?.source?.stop()} className="mt-3 w-full" />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {[-10, -1, 1, 10].map((by) => <button key={by} type="button" onClick={() => seek(here() + by)} aria-label={`${Math.abs(by)} seconds ${by < 0 ? 'back' : 'forward'}`} className={`${button} min-w-14 px-3`}>{by < 0 ? '−' : '+'}{Math.abs(by)}s</button>)}
              </div>
              <p className="mt-4 text-lg font-bold">Now at {clock(time)}. What should happen here?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => here() < changes.end && setChanges({ ...changes, start: here() })} className={button}>Start here</button>
                <button type="button" onClick={() => here() > changes.start && setChanges({ ...changes, end: here() })} className={button}>End here</button>
                <button type="button" onClick={() => (track ? add([here()]) : setNote('Choose some music first.'))} className={button}><Music2 size={18} aria-hidden /> Music here</button>
                {cutFrom === undefined ? <button type="button" onClick={() => setCutFrom(here())} className={button}><Scissors size={18} aria-hidden /> Cut out from here</button> : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const [from, to] = [cutFrom, here()].sort((a, b) => a - b)
                        if (to - from < 0.05) return setNote('Move to where the cut should stop, then press it.')
                        setChanges({ ...changes, cuts: [...changes.cuts, { from, to }] })
                        setCutFrom(undefined)
                      }}
                      className="pill bg-fg text-page"
                    ><Scissors size={18} aria-hidden /> …to here ({clock(cutFrom)} to {clock(time)})</button>
                    <button type="button" onClick={() => setCutFrom(undefined)} className={button}>Do not cut</button>
                  </>
                )}
              </div>
            </section>

            <section className={card}>
              <h3 className="text-2xl">Music for the breaks</h3>
              <div className="mt-2 flex flex-wrap items-end gap-3">
                {tracks.length > 0 && <label className="min-w-0 flex-1 font-semibold">Which music?<select value={track} onChange={(e) => setTrack(Number(e.target.value))} className="field">{tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
                <label className={`${button} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-(--focus)`}>
                  Use music from this device
                  <input
                    type="file"
                    accept="audio/*,.mp3,.m4a"
                    className="sr-only"
                    onChange={(e) => {
                      const own = e.target.files?.[0]
                      if (!own) return
                      const id = -Date.now()
                      setTracks((old) => [...old, { id, name: own.name.replace(/\.\w+$/, ''), get: () => own.arrayBuffer() }])
                      setTrack(id)
                    }}
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => {
                  const plan = suggest(levels!, length)
                  setChanges({ ...changes, start: plan.start, end: plan.end, music: [] })
                  if (track) add(plan.at)
                  setNote(track ? `Done. Music in ${plan.at.length} places, and no silence at the ends. Look below, and change what you like.` : 'The silence at the ends is gone. Choose some music, then press it again to fill the breaks.')
                }}
                className="pill mt-4 bg-amber text-ink"
              ><Sparkles size={20} aria-hidden /> Do it for me</button>
              <p className="mt-2 text-slate">Takes the silence off both ends, and puts music at the start, at the end, and at a pause about every eight minutes.</p>
              <p role="status" className="mt-2 font-semibold empty:hidden">{note}</p>
              {pauses.length > 0 && (
                <>
                  <h4 className="mt-5 text-lg font-bold">Pauses we found</h4>
                  <ul className="mt-1 divide-y divide-line">
                    {pauses.map((p) => (
                      <li key={p.from} className="flex flex-wrap items-center gap-2 py-2">
                        <span className="flex-1 text-lg tabular-nums">{clock(p.from)} <span className="text-slate">({(p.to - p.from).toFixed(1)}s)</span></span>
                        <button type="button" onClick={() => { seek(p.from - 3); player.current?.play() }} aria-label={`Hear the pause at ${clock(p.from)}`} className={button}><Play size={18} aria-hidden /> Hear</button>
                        <button type="button" onClick={() => (track ? add([(p.from + p.to) / 2]) : setNote('Choose some music first.'))} aria-label={`Music at ${clock(p.from)}`} className={button}><Music2 size={18} aria-hidden /> Music</button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            {rows.length > 0 && (
              <section className={card}>
                <h3 className="text-2xl">Your changes</h3>
                <ul className="mt-2 divide-y divide-line">
                  {rows.map((r) => (
                    <li key={r.key} className="flex flex-wrap items-center gap-2 py-3">
                      <div className="min-w-0 flex-1 basis-64 text-lg font-semibold">{r.what}</div>
                      {r.hear && <button type="button" onClick={r.hear} className={button}><Play size={18} aria-hidden /> Hear it</button>}
                      <button type="button" onClick={r.undo} aria-label="Undo this change" className="grid size-12 cursor-pointer place-items-center rounded-full hover:bg-tint"><Trash2 size={20} aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
        <div className="sticky bottom-0 mt-6 border-t border-line bg-page pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <p role="alert" className="mb-3 rounded-xl border-2 border-fg p-3 text-lg font-semibold empty:hidden">{error}</p>
          {voice && (
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" onClick={make} aria-disabled={making !== undefined} className="pill min-h-14 bg-amber px-8 text-xl text-ink aria-disabled:opacity-60 max-sm:w-full">{making === undefined ? 'Use this recording' : `Making it… ${Math.round(making * 100)}%`}</button>
              <p className="text-lg text-slate">It will last {clock(lasts(list))}{changed && `, and was ${clock(length)}`}.</p>
            </div>
          )}
        </div>
      </div>
    </dialog>,
    document.body,
  )
}

/** The recording as a picture: tall where it is loud, pale where it is cut, and a mark where music comes */
function Wave({ levels, length, changes, cutFrom, time, seek }: { levels: Float32Array; length: number; changes: Changes; cutFrom?: number; time: number; seek: (to: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!
    const draw = el.getContext('2d')!
    const { width, height } = el
    const style = getComputedStyle(el)
    const top = levels.reduce((a, b) => Math.max(a, b), 0.001)
    const bars = 300
    draw.clearRect(0, 0, width, height)
    for (let i = 0; i < bars; i++) {
      const at = (i / bars) * length
      const part = levels.subarray(Math.floor((i / bars) * levels.length), Math.max(Math.floor((i / bars) * levels.length) + 1, Math.floor(((i + 1) / bars) * levels.length)))
      const tall = Math.max(4, (part.reduce((a, b) => Math.max(a, b), 0) / top) * height * 0.8)
      const gone = at < changes.start || at > changes.end || changes.cuts.some((c) => at >= c.from && at <= c.to)
      const marked = cutFrom !== undefined && at >= Math.min(cutFrom, time) && at <= Math.max(cutFrom, time)
      draw.globalAlpha = gone ? 0.2 : 1
      draw.fillStyle = marked ? '#dc2626' : style.color
      draw.fillRect((i / bars) * width, (height - tall) / 2, (width / bars) * 0.6, tall)
    }
    draw.globalAlpha = 1
    for (const m of changes.music) {
      draw.fillStyle = '#b45309'
      draw.beginPath()
      draw.arc(Math.min(width - 12, Math.max(12, (m.at / length) * width)), 12, 11, 0, 7)
      draw.fill()
    }
  })
  return (
    <div className="relative">
      <canvas ref={canvas} width={1200} height={200} onClick={(e) => seek((e.nativeEvent.offsetX / e.currentTarget.clientWidth) * length)} className="block h-28 w-full cursor-pointer" aria-hidden />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#dc2626]" style={{ left: `${length ? (time / length) * 100 : 0}%` }} />
    </div>
  )
}
