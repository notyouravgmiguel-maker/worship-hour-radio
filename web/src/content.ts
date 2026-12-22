// Everything marked SAMPLE is placeholder copy. Replace it before launch.
export type Episode = {
  slug: string
  title: string
  programme: string
  /** File name in public/covers, one cover per programme */
  cover: string
  /** Path in public/ */
  audio: string
  /** The day it came out, as YYYY-MM-DD */
  date: string
  /** How long it lasts, in seconds */
  seconds: number
  /** One paragraph each */
  notes: string[]
  transcript?: string
  /** This episode's own page on a platform, e.g. { spotify: 'https://...' }. Without it, the show's page is used. */
  links?: Partial<Record<Platform, string>>
}

export type Platform = 'spotify' | 'applepodcasts' | 'amazonmusic' | 'youtube'

// The show's page on each platform. While all are empty the site says "Coming soon to".
// Fill one in and it becomes a "Listen on" button on the home page, in the player and on every episode.
export const platforms: { brand: Platform; url: string }[] = [
  { brand: 'spotify', url: '' },
  { brand: 'applepodcasts', url: '' },
  { brand: 'amazonmusic', url: '' },
  { brand: 'youtube', url: '' },
]

// SAMPLE: replaced by GET /api/episodes in Phase 4.
export const episodes: Episode[] = [
  { slug: 'sample-journey', title: 'A minister tells the story behind the song', programme: 'The Journey', cover: 'journey', audio: 'sample.wav', date: '2026-12-22', seconds: 12, notes: ['A guest on The Journey talks about the song they are known for: where it came from, and what it cost to write.', 'This is a sample. The sound is only a test tone.'] },
  { slug: 'sample-testimony', title: 'A listener shares what God has done', programme: 'Testimony Time', cover: 'testimony', audio: 'sample.wav', date: '2026-12-22', seconds: 12, notes: ['A listener tells, in their own words, what God has done for them.', 'This is a sample. The sound is only a test tone.'] },
  { slug: 'sample-prayer', title: 'Praying together for our families', programme: 'Prayer Time', cover: 'prayer', audio: 'sample.wav', date: '2026-12-22', seconds: 12, notes: ['A guided time of prayer for the home. Join in from wherever you are.', 'This is a sample. The sound is only a test tone.'] },
  { slug: 'sample-bible', title: 'Day 1: In the beginning', programme: 'Bible Reading', cover: 'bible', audio: 'sample.wav', date: '2026-12-22', seconds: 12, notes: ['The first reading in our plan to go through the whole Bible in a year: Genesis 1.', 'This is a sample. The sound is only a test tone.'] },
]

// The closing call to action: each answer plays one episode.
export const needs = [
  { need: 'I need prayer', slug: 'sample-prayer' },
  { need: 'I need some hope', slug: 'sample-testimony' },
  { need: 'I want to hear the Word', slug: 'sample-bible' },
  { need: 'I want to worship', slug: 'sample-journey' },
]

export const programmes: { name: string; line: string; photo: string }[] = [
  { name: 'The Journey', line: 'Interviews with gospel song ministers from Ondo State.', photo: 'photos/singer.webp' },
  { name: 'Testimony Time', line: 'People telling, in their own voices, what God has done.', photo: 'photos/stage-mic.webp' },
  { name: 'Prayer Time', line: 'Prayer sessions to join from wherever you are.', photo: 'photos/praying.webp' },
]

export const alsoOnAir = [
  { name: 'Bible reading', text: 'A reading for every day of the year, so you can go through the whole Bible with us.' },
  { name: 'Talk shows', text: 'Conversations about faith and the everyday decisions it shapes.' },
  { name: 'Gospel music', text: 'Songs of worship, including music from ministers you will meet on The Journey.' },
  { name: 'Moral stories', text: 'Short stories with a lesson, for children and the adults listening with them.' },
]

export type Testimony = { name: string; source: string; text: string }

// Told in the Bible (KJV). Add listeners' own words here, with their permission, as they come in:
// { name: 'First name', source: 'Town', text: '...' }
export const testimonies: Testimony[] = [
  { name: 'The man born blind', source: 'John 9:25', text: 'One thing I know, that, whereas I was blind, now I see.' },
  { name: 'David', source: 'Psalm 34:4', text: 'I sought the LORD, and he heard me, and delivered me from all my fears.' },
  { name: 'Hannah', source: '1 Samuel 1:27', text: 'For this child I prayed; and the LORD hath given me my petition which I asked of him.' },
  { name: 'The woman at the well', source: 'John 4:29', text: 'Come, see a man, which told me all things that ever I did: is not this the Christ?' },
  { name: 'Paul', source: '2 Timothy 4:17', text: 'The Lord stood with me, and strengthened me.' },
  { name: 'Mary', source: 'Luke 1:49', text: 'For he that is mighty hath done to me great things; and holy is his name.' },
  { name: 'Jonah', source: 'Jonah 2:2', text: 'I cried by reason of mine affliction unto the LORD, and he heard me.' },
]

export type Event = {
  name: string
  /** YYYY-MM-DD. The event leaves the site by itself the day after. */
  date: string
  text: string
  verse?: string
  /** For your own events, e.g. 'City Hall, Akure, 4 pm' */
  place?: string
  link?: string
}

// Dates in the Christian year, soonest first. Put your own events in between.
export const events: Event[] = [
  { name: 'Christmas Day', date: '2026-12-25', text: 'The birth of Jesus Christ.', verse: 'Luke 2:11' },
  { name: 'Crossover night', date: '2026-12-31', text: 'Going into the new year in prayer and thanksgiving.', verse: 'Psalm 90:12' },
  { name: 'World Radio Day', date: '2027-02-13', text: 'The world celebrates radio. We thank God for a way to be heard.', verse: 'Romans 10:17' },
  { name: 'World Day of Prayer', date: '2027-03-05', text: 'Christians in many countries pray together on one day.', verse: '1 Thessalonians 5:17' },
  { name: 'Good Friday', date: '2027-03-26', text: 'Remembering the death of Jesus on the cross.', verse: 'Romans 5:8' },
  { name: 'Easter Sunday', date: '2027-03-28', text: 'He is risen.', verse: 'Matthew 28:6' },
  { name: 'Pentecost Sunday', date: '2027-05-16', text: 'The coming of the Holy Spirit.', verse: 'Acts 2:4' },
  { name: 'Christmas Day', date: '2027-12-25', text: 'The birth of Jesus Christ.', verse: 'Luke 2:11' },
]

// The About page. Each part shows once it is filled in.
export const about = {
  /** Why Worship Hour Radio started, one paragraph each */
  story: [] as string[],
  /** photo: a file in public/, e.g. 'photos/ada.webp' */
  people: [] as { name: string; role: string; photo?: string }[],
}

// Leave a value empty until it is real: the page then hides it.
export const contact = {
  whatsapp: '', // digits only with country code, e.g. 2348012345678
  email: '',
  whatsappChannel: '', // full link, e.g. https://whatsapp.com/channel/...
}
