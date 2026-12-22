// Run with: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clock, load, save, searchEpisodes } from '../src/lib.ts'

test('clock', () => {
  assert.deepEqual([0, 9.9, 75, 600, 3675].map(clock), ['0:00', '0:09', '1:15', '10:00', '1:01:15'])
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
