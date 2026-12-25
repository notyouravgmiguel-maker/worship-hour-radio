// Run with: npm test
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { events } from '../src/content.ts'
import { asset, bibleLink, clock, coverImage, episodeInfo, listenOn, load, nextEpisode, save, searchEpisodes, upcoming } from '../src/lib.ts'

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

test('content comes from the database, and the built-in lists stay when it fails', async () => {
  const content = await import('../src/content.ts')
  const samples = content.episodes
  const answer = (body, status = 200) => { globalThis.fetch = async () => new Response(body, { status }) }
  console.warn = () => {}
  const fresh = JSON.stringify({ episodes: [{ slug: 'new' }], programmes: [], events: [], testimonies: [], platforms: [], about: { story: [], people: [] }, contact: {} })
  for (const [body, status] of [['<html>'], ['{"episodes":[]}'], [fresh, 503]]) {
    answer(body, status)
    await content.loadContent('x')
    assert.equal(content.episodes, samples)
  }
  answer(fresh)
  await content.loadContent('x')
  assert.deepEqual([content.episodes, content.events], [[{ slug: 'new' }], []])
})

test('the newsletter takes the place of a waitlist that is off, but not before the site opens', async () => {
  const content = await import('../src/content.ts')
  const with_ = async (words) => {
    globalThis.fetch = async () => new Response(JSON.stringify({ episodes: [], programmes: [], events: [], testimonies: [], platforms: [], about: { story: [], people: [] }, contact: {}, words }))
    await content.loadContent('x')
    return [content.linked('/waitlist/'), content.joinWords('title')]
  }
  assert.deepEqual(await with_({}), [true, 'Join the waitlist'])
  assert.deepEqual(await with_({ 'feature.waitlist': 'off' }), [true, 'Get our newsletter'])
  assert.deepEqual(await with_({ 'feature.waitlist': 'off', 'site.open': 'off' }), [true, 'Join the waitlist'])
  assert.equal((await with_({ 'feature.waitlist': 'off', 'feature.newsletter': 'off' }))[0], false)
})

test('uploaded files keep their own address', () => {
  assert.equal(asset('https://media.example/a.mp3'), 'https://media.example/a.mp3')
  assert.equal(coverImage({ cover: 'https://media.example/a.png' }, 'jpg'), 'https://media.example/a.png')
})

test('after an episode: the same programme first, then the next, then the newest', () => {
  const list = [['a', 'P'], ['b', 'Q'], ['c', 'P'], ['d', 'R']].map(([slug, programme]) => ({ slug, programme }))
  assert.deepEqual(list.map((e) => nextEpisode(list, e)?.slug), ['c', 'c', 'd', 'a'])
  assert.equal(nextEpisode([list[0]], list[0]), undefined)
})

test('Bible links', () => {
  assert.equal(bibleLink('Genesis 49–50; Exodus 1'), 'https://www.biblegateway.com/passage/?search=Genesis%2049-50%3B%20Exodus%201&version=KJV')
})

test('the starting words in the database are the ones built into the site', () => {
  const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8').replaceAll('\r', '')
  const quote = (text) => `'${text.replaceAll("'", "''").replaceAll('\n', '\\n')}'`
  const rows = Object.entries(JSON.parse(read('../src/words.json'))).map(([name, rest]) => `  (${[name, ...rest].map(quote).join(', ')})`)
  assert.ok(read('../../database/seed.sql').includes(`(name, page, label, kind, value) VALUES\n${rows.join(',\n')};`))
})

test('flyer words fit their line, also one that is too long by itself', async () => {
  const { lines } = await import('../src/lib.ts')
  const letters = (text) => text.length
  assert.deepEqual(lines(letters, 'To speak LIFE to the world', 9), ['To speak', 'LIFE to', 'the world'])
  assert.deepEqual(lines(letters, 'a worshiphour.example', 8), ['a', 'worshiph', 'our.exam', 'ple'])
  assert.deepEqual(lines(letters, 'one\ntwo', 9), ['one', 'two'])
})
