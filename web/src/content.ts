// Everything marked SAMPLE is placeholder copy. Replace it before launch.
export type Episode = {
  slug: string
  title: string
  programme: string
  /** File name in public/covers, one cover per programme */
  cover: string
  /** Path in public/ */
  audio: string
  /** One paragraph each */
  notes: string[]
  transcript?: string
}

// SAMPLE: replaced by GET /api/episodes in Phase 4.
export const episodes: Episode[] = [
  { slug: 'sample-journey', title: 'A minister tells the story behind the song', programme: 'The Journey', cover: 'journey', audio: 'sample.wav', notes: ['A guest on The Journey talks about the song they are known for: where it came from, and what it cost to write.', 'This is a sample. The sound is only a test tone.'] },
  { slug: 'sample-testimony', title: 'A listener shares what God has done', programme: 'Testimony Time', cover: 'testimony', audio: 'sample.wav', notes: ['A listener tells, in their own words, what God has done for them.', 'This is a sample. The sound is only a test tone.'] },
  { slug: 'sample-prayer', title: 'Praying together for our families', programme: 'Prayer Time', cover: 'prayer', audio: 'sample.wav', notes: ['A guided time of prayer for the home. Join in from wherever you are.', 'This is a sample. The sound is only a test tone.'] },
  { slug: 'sample-bible', title: 'Day 1: In the beginning', programme: 'Bible Reading', cover: 'bible', audio: 'sample.wav', notes: ['The first reading in our plan to go through the whole Bible in a year: Genesis 1.', 'This is a sample. The sound is only a test tone.'] },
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

// Leave a value empty until it is real: the page then hides it.
export const contact = {
  whatsapp: '', // digits only with country code, e.g. 2348012345678
  email: '',
  whatsappChannel: '', // full link, e.g. https://whatsapp.com/channel/...
}
