// The sums behind Studio.tsx: where the quiet places are, and how the voice and the music go together.
// Every time is in seconds of the original recording. No browser parts, so test/mix.test.mjs can run it.

export type Sound = { rate: number; channels: Float32Array[] }
export type Span = { from: number; to: number }
/** The voice stops for it, and goes on where it stopped */
export type Music = { id: number; at: number; track: number; seconds: number; loud: number }
export type Changes = { start: number; end: number; cuts: Span[]; music: Music[] }
export type Piece = ({ kind: 'voice' } & Span) | { kind: 'music'; music: Music }

/** A name for a track from its file: "someone-piano-worship-184108.mp3" is how Pixabay calls its music */
export function trackDetails(file: string) {
  const plain = file.replace(/\.\w+$/, '')
  const [, artist, title, number] = plain.match(/^([a-z0-9_]+)-(.+)-(\d{5,7})$/) ?? []
  const name = (title ?? plain).replace(/[-_]+/g, ' ').trim()
  return { name: (name.charAt(0).toUpperCase() + name.slice(1)).slice(0, 150), ...(number && { licence: `Pixabay Content License, by ${artist}, track ${number} on pixabay.com/music` }) }
}

const STEP = 0.05
const rms = (data: Float32Array, from: number, to: number) => {
  let sum = 0
  for (let i = from; i < to; i++) sum += data[i] * data[i]
  return Math.sqrt(sum / Math.max(1, to - from))
}
/** How loud each twentieth of a second is */
export function loudness({ rate, channels: [data] }: Sound) {
  const size = Math.round(rate * STEP)
  return Float32Array.from({ length: Math.ceil(data.length / size) }, (_, i) => rms(data, i * size, Math.min(data.length, (i + 1) * size)))
}
/** How loud someone speaks, without the pauses */
export function speaking(levels: Float32Array) {
  const sorted = levels.slice().sort()
  return sorted[Math.floor(sorted.length * 0.8)] ?? 0
}

/** Where nobody speaks for a while */
export function quiet(levels: Float32Array, least = 1): Span[] {
  const limit = Math.max(0.0015, speaking(levels) * 0.1)
  const found: Span[] = []
  let from = -1
  for (let i = 0; i <= levels.length; i++) {
    if (i < levels.length && levels[i] < limit) {
      if (from < 0) from = i
    } else if (from >= 0) {
      if ((i - from) * STEP >= least - 1e-9) found.push({ from: from * STEP, to: i * STEP })
      from = -1
    }
  }
  return found
}

/** "Do it for me": no silence at the ends, and music at the start, at the end, and about every eight minutes at the longest pause nearby */
export function suggest(levels: Float32Array, length: number): { start: number; end: number; at: number[] } {
  const pauses = quiet(levels)
  const first = pauses.find((p) => p.from === 0)
  const last = pauses.find((p) => p.to >= length - STEP)
  const start = first && first !== last ? Math.max(0, first.to - 0.3) : 0
  const end = last && first !== last ? Math.min(length, last.from + 0.5) : length
  const at = [start]
  for (let t = start + 480; t < end - 240; t += 480) {
    const near = pauses.filter((p) => Math.abs((p.from + p.to) / 2 - t) < 150).sort((a, b) => b.to - b.from - (a.to - a.from))[0]
    if (near) at.push((near.from + near.to) / 2)
  }
  return { start, end, at: [...at, end] }
}

/** What is heard, in order */
export function pieces({ start, end, cuts, music }: Changes): Piece[] {
  let voice: Span[] = [{ from: start, to: end }]
  for (const cut of cuts) voice = voice.flatMap(({ from, to }) => [{ from, to: Math.min(to, cut.from) }, { from: Math.max(from, cut.to), to }]).filter((v) => v.to - v.from > 0.001)
  const list: Piece[] = []
  const waiting = [...music].sort((a, b) => a.at - b.at)
  for (const span of voice) {
    let from = span.from
    while (waiting.length && waiting[0].at < span.to) {
      const next = waiting.shift()!
      if (next.at > from) list.push({ kind: 'voice', from, to: next.at })
      from = Math.max(from, next.at)
      list.push({ kind: 'music', music: next })
    }
    list.push({ kind: 'voice', from, to: span.to })
  }
  return [...list, ...waiting.map((m) => ({ kind: 'music' as const, music: m }))]
}
export const lasts = (list: Piece[]) => list.reduce((sum, p) => sum + (p.kind === 'voice' ? p.to - p.from : p.music.seconds), 0)

/** The sound itself, a few seconds at a time so that a long recording never sits in the memory twice */
export function* render(list: Piece[], voice: Sound, tracks: Map<number, Sound>): Generator<Float32Array<ArrayBuffer>[]> {
  const { rate } = voice
  const used = list.flatMap((p) => (p.kind === 'music' ? [tracks.get(p.music.track)!] : []))
  const count = [voice, ...used].some((s) => s.channels.length > 1) ? 2 : 1
  const level = speaking(loudness(voice)) || 0.1
  for (const piece of list) {
    const sound = piece.kind === 'voice' ? voice : tracks.get(piece.music.track)!
    const from = piece.kind === 'voice' ? Math.round(piece.from * rate) : 0
    const total = Math.round((piece.kind === 'voice' ? piece.to - piece.from : piece.music.seconds) * rate)
    // A cut without a tiny fade clicks. Music comes in softly and leaves slowly
    const [fadeIn, fadeOut] = (piece.kind === 'voice' ? [0.01, 0.01] : [0.5, Math.min(2, piece.music.seconds / 3)]).map((s) => s * rate)
    let gain = 1
    if (piece.kind === 'music') {
      let peak = 0
      for (const data of sound.channels) for (let i = 0; i < Math.min(total, data.length); i++) peak = Math.max(peak, Math.abs(data[i]))
      gain = Math.min((level / (speaking(loudness(sound)) || 1)) * piece.music.loud, 0.95 / (peak || 1))
    }
    for (let done = 0; done < total; done += rate * 5) {
      const size = Math.min(rate * 5, total - done)
      yield Array.from({ length: count }, (_, c) => {
        const data = sound.channels[c] ?? sound.channels[0]
        const out = new Float32Array(size)
        for (let i = 0; i < size; i++) {
          const n = done + i
          // Music that is shorter than the break starts again
          out[i] = (data[piece.kind === 'voice' ? from + n : n % data.length] ?? 0) * gain * Math.min(1, n / fadeIn, (total - n) / fadeOut)
        }
        return out
      })
    }
  }
}
