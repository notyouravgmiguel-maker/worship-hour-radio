import type { Episode, Event, platforms } from './content'

/** Address of a file in public/, wherever the site is hosted. Uploaded files already have a full address. */
export const asset = (path: string) => (/^https?:/.test(path) ? path : import.meta.env.BASE_URL + path)

/** The small webp for the page, or the large jpg for the lock screen. An uploaded cover is one file for both. */
export const coverImage = ({ cover }: Episode, type: 'webp' | 'jpg' = 'webp') => asset(cover.includes('/') ? cover : `covers/${cover}.${type}`)

/** 75 -> "1:15", 3675 -> "1:01:15" */
export function clock(seconds: number) {
  const s = Math.floor(seconds)
  const mm = Math.floor(s / 60) % 60
  const ss = String(s % 60).padStart(2, '0')
  return s >= 3600 ? `${Math.floor(s / 3600)}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`
}

// Dates are written as plain days, so they are read and shown in UTC: no time zone can move them
const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })

/** "14 min • Dec 22, 2026" */
export const episodeInfo = ({ seconds, date }: Episode) =>
  `${seconds < 60 ? `${seconds} sec` : `${Math.round(seconds / 60)} min`} • ${day.format(new Date(date))}`

/** What to offer after an episode: the programme's next older one, else the next in the list, else the newest. */
export function nextEpisode(episodes: Episode[], current: Episode) {
  const at = episodes.findIndex((e) => e.slug === current.slug)
  const older = episodes.slice(at + 1)
  return older.find((e) => e.programme === current.programme) ?? older.at(0) ?? episodes.find((e) => e.slug !== current.slug)
}

/** A reading such as "Genesis 49–50; Exodus 1–2" on Bible Gateway, in the King James Version */
export const bibleLink = (reading: string) => `https://www.biblegateway.com/passage/?search=${encodeURIComponent(reading.replaceAll('–', '-'))}&version=KJV`

/** The samples' addresses start with sample- */
export const hasSamples = (episodes: Episode[]) => episodes.some((e) => e.slug.startsWith('sample-'))

/** Today's and later events, soonest first. today is YYYY-MM-DD. */
export const upcoming = (events: Event[], today = new Date().toLocaleDateString('en-CA')) =>
  events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))

/** Where to listen: this episode's own link, else the show's. With no links at all, every platform as "coming soon". */
export function listenOn(all: typeof platforms, episode?: Episode) {
  const list = all.map(({ brand, url }) => ({ brand, url: episode?.links?.[brand] || url }))
  const live = list.filter((p) => p.url)
  return { live: live.length > 0, list: live.length > 0 ? live : list }
}

// Accents are ignored, so "oluwa" finds "Olúwa"
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function searchEpisodes(episodes: Episode[], query: string, programme: string) {
  const words = plain(query).split(/\s+/).filter(Boolean)
  return episodes.filter((e) => {
    const text = plain([e.title, e.programme, ...e.notes].join(' '))
    return (!programme || e.programme === programme) && words.every((word) => text.includes(word))
  })
}

/** localStorage throws when the visitor has blocked it; the site must work without it. */
export function load<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key)!) ?? fallback
  } catch {
    return fallback
  }
}

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Not remembered, nothing else breaks
  }
}

/** Is this a phone or tablet, with the dock? The same question as max-md in index.css */
export const isApp = () => matchMedia('(max-width: 47.99rem), (max-width: 87.49rem) and (pointer: coarse)').matches

/** Breaks the text into lines that fit. A word that is too long by itself is broken too */
export function lines(measure: (text: string) => number, text: string, width: number) {
  const all: string[] = []
  for (const part of text.split('\n')) {
    let line = ''
    for (const word of part.trim().split(/\s+/)) {
      if (measure(line ? `${line} ${word}` : word) <= width) {
        line = line ? `${line} ${word}` : word
        continue
      }
      if (line) all.push(line)
      line = ''
      for (const letter of word) {
        if (line && measure(line + letter) > width) {
          all.push(line)
          line = ''
        }
        line += letter
      }
    }
    all.push(line)
  }
  return all
}
