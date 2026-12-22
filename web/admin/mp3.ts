import { createMp3Encoder } from 'wasm-media-encoders'
import type { Sound } from './mix'

// Enough for speech and songs in an MP3, and a third less memory than a CD
export const RATE = 32000
// shortcut: the whole recording is in the memory, an hour is about 900 MB. Longer ones need a program that works in parts.
export const LONGEST = 3600

export async function decode(data: ArrayBuffer): Promise<Sound> {
  const sound = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(data).catch(() => {
    throw new Error('We cannot open this sound. Use MP3, M4A, WAV, FLAC, OGG, OPUS, AAC or WEBM.')
  })
  return { rate: RATE, channels: Array.from({ length: Math.min(2, sound.numberOfChannels) }, (_, i) => sound.getChannelData(i)) }
}
const breathe = () => new Promise((go) => setTimeout(go))

/** Makes one MP3 of pieces that each have the same channels. Gives nothing when it is told to stop. */
export async function encode(chunks: Iterable<Float32Array[]>, seconds: number, name: string, onProgress: (part: number) => void, stopped = () => false) {
  const encoder = await createMp3Encoder()
  const parts: Uint8Array<ArrayBuffer>[] = []
  let ready = 0
  for (const chunk of chunks) {
    if (stopped()) return
    if (ready === 0) encoder.configure({ sampleRate: RATE, channels: chunk.length as 1 | 2, bitrate: chunk.length === 2 ? 128 : 96 })
    parts.push(new Uint8Array(encoder.encode(chunk as [Float32Array]))) // a copy: the encoder uses its memory again
    ready += chunk[0].length / RATE
    onProgress(ready / seconds)
    await breathe()
  }
  parts.push(new Uint8Array(encoder.finalize()))
  return new File(parts, `${name.replace(/\.\w+$/, '')}.mp3`, { type: 'audio/mpeg' })
}

/** Any sound this browser can open becomes an MP3, which every phone and podcast app can play */
export async function toMp3(file: File, onProgress: (part: number) => void) {
  const address = URL.createObjectURL(file)
  const long = await new Promise<boolean>((ok) => {
    const probe = new Audio(address)
    probe.onloadedmetadata = () => ok(Number.isFinite(probe.duration) && probe.duration > LONGEST)
    probe.onerror = () => ok(false) // decoding says what is wrong
  }).finally(() => URL.revokeObjectURL(address))
  if (long) throw new Error('This recording is longer than an hour, too big to change into an MP3 here. Save it as an MP3 or M4A first.')
  const { channels } = await decode(await file.arrayBuffer())
  const step = RATE * 5
  function* chunks() {
    for (let at = 0; at < channels[0].length; at += step) yield channels.map((c) => c.subarray(at, at + step))
  }
  return (await encode(chunks(), channels[0].length / RATE, file.name, onProgress))!
}
