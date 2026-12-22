import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lasts, loudness, pieces, quiet, render, suggest, trackDetails } from '../admin/mix.ts'

const rate = 1000
/** [[seconds, loudness], ...] as a buzz */
const sound = (parts, channels = 1) => {
  const data = Float32Array.from(parts.flatMap(([seconds, loud]) => Array.from({ length: seconds * rate }, (_, i) => (i % 2 ? loud : -loud))))
  return { rate, channels: Array(channels).fill(data) }
}
const near = (a, b, by = 0.06) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`)
const whole = (chunks) => Float32Array.from([...chunks].flatMap(([left]) => [...left]))

test('pauses are found, short ones are not', () => {
  const found = quiet(loudness(sound([[2, 0], [10, 0.3], [0.5, 0], [10, 0.3], [3, 0.004], [10, 0.3]])))
  assert.equal(found.length, 2)
  near(found[1].from, 22.5)
  near(found[1].to, 25.5)
  assert.deepEqual(quiet(new Float32Array(0)), [])
})

test('do it for me: trims the ends, and puts music at the longest pause about every eight minutes', () => {
  const s = sound([[3, 0], [450, 0.3], [1.2, 0], [60, 0.3], [4, 0], [500, 0.3], [5, 0]])
  const { start, end, at } = suggest(loudness(s), 1023.2)
  near(start, 2.7)
  near(end, 1018.7)
  assert.equal(at.length, 3)
  near(at[1], 516.2)
  // Nothing but silence stays as it is
  assert.deepEqual(suggest(loudness(sound([[5, 0]])), 5), { start: 0, end: 5, at: [0, 5] })
})

test('cuts and music in order, also at the ends and inside a cut', () => {
  const m = (id, at) => ({ id, at, track: 1, seconds: 5, loud: 1 })
  const list = pieces({ start: 2, end: 60, cuts: [{ from: 10, to: 20 }, { from: 15, to: 25 }], music: [m(3, 60), m(2, 17), m(1, 2)] })
  assert.deepEqual(list.map((p) => (p.kind === 'voice' ? [p.from, p.to] : p.music.id)), [1, [2, 10], 2, [25, 60], 3])
  assert.equal(lasts(list), 58)
  assert.deepEqual(pieces({ start: 0, end: 5, cuts: [{ from: 0, to: 5 }], music: [] }), [])
})

test('the sound: right length, music as loud as the voice, repeated when short, never too loud', () => {
  const voice = sound([[20, 0.2]])
  const music = { id: 1, at: 10, track: 7, seconds: 9, loud: 1 }
  const list = pieces({ start: 0, end: 20, cuts: [], music: [music] })
  const out = whole(render(list, voice, new Map([[7, sound([[3, 0.8]])]])))
  assert.equal(out.length, 29 * rate)
  near(Math.abs(out[5000]), 0.2, 0.01)
  near(Math.abs(out[14000]), 0.2, 0.01)
  assert.equal(Math.abs(out[10000]), 0) // starts from nothing
  near(Math.abs(out[18990]), 0, 0.01)
  near(Math.abs(out[25000]), 0.2, 0.01)
  const loud = whole(render(list, sound([[20, 0.9]]), new Map([[7, sound([[3, 0.8]])]])))
  assert.ok(loud.every((v) => Math.abs(v) <= 0.96))
  assert.equal([...render(list, voice, new Map([[7, sound([[3, 0.8]], 2)]]))][0].length, 2) // stereo music keeps both sides
})

test('a track gets its name from its file', () => {
  assert.deepEqual(trackDetails('jonathan_diazpro-piano-worship-184108.mp3'), { name: 'Piano worship', licence: 'Pixabay Content License, by jonathan_diazpro, track 184108 on pixabay.com/music' })
  assert.deepEqual(trackDetails('My own_song.wav'), { name: 'My own song' })
})
