// Run with: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { events } from '../src/content.ts'
import { clock, episodeInfo, listenOn, load, save, searchEpisodes, upcoming } from '../src/lib.ts'

test('clock', () => {
  assert.deepEqual([0, 9.9, 75, 600, 3675].map(clock), ['0:00', '0:09', '1:15', '10:00', '1:01:15'])
})

test('episode length and date', () => {
  assert.equal(episodeInfo({ seconds: 12, date: '2026-12-22' }), '12 sec • Dec 22, 2026')
  assert.equal(episodeInfo({ seconds: 850, date: '2027-01-01' }), '14 min • Jan 1, 2027')
})

test('events show until the day is over, soonest first', () => {
  const list = [{ date: '2027-03-28' }, { date: '2026-12-25' }, { date: '2026-12-31' }]
  assert.deepEqual(upcoming(list, '2026-12-31').map((e) => e.date), ['2026-12-31', '2027-03-28'])
  assert.ok(events.every((e) => new Date(e.date).toISOString().startsWith(e.date)))
})

test('platforms: coming soon until one has a link, and an episode link wins', () => {
  const none = [{ brand: 'spotify', url: '' }, { brand: 'youtube', url: '' }]
  assert.deepEqual(listenOn(none), { live: false, list: none })
  assert.deepEqual(listenOn(none, { links: { youtube: 'e' } }), { live: true, list: [{ brand: 'youtube', url: 'e' }] })
  const show = [{ brand: 'spotify', url: 'show' }, { brand: 'youtube', url: '' }]
  assert.deepEqual(listenOn(show, { links: { spotify: 'e' } }).list, [{ brand: 'spotify', url: 'e' }])
  assert.deepEqual(listenOn(show, {}).list, [{ brand: 'spotify', url: 'show' }])
})

test('search matches all words, ignores accents and case, and filters by programme', () => {
  const list = [
    { title: 'Ẹ yin Olúwa', programme: 'Testimony Time', notes: ['Healing'] },
    { title: 'Praying for families', programme: 'Prayer Time', notes: [] },
  ]
  const find = (q, p = '') => searchEpisodes(list, q, p).map((e) => e.title)
  assert.deepEqual(find('OLUWA healing'), ['Ẹ yin Olúwa'])
  assert.deepEqual(find('oluwa families'), [])
  assert.equal(find('  ').length, 2)
  assert.deepEqual(find('', 'Prayer Time'), ['Praying for families'])
})

test('storage that throws or holds rubbish falls back', () => {
  globalThis.localStorage = { getItem: () => '{oops', setItem: () => { throw Error('blocked') } }
  assert.deepEqual(load('positions', {}), {})
  save('positions', { a: 1 })
})
