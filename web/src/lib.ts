import type { Episode, Event, platforms } from './content'

/** Address of a file in public/, wherever the site is hosted. */
export const asset = (path: string) => import.meta.env.BASE_URL + path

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
