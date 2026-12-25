import { AtSign, Image, KeyRound, MessageCircle, BookOpen, CalendarDays, FileMusic, Headphones, MailOpen, Mic, Music2, PenLine, Podcast, Quote, Store, ToggleRight, Type, UsersRound, type LucideIcon } from 'lucide-react'
import { clock } from '../src/lib'
import { niceDate, stationNow, type Row } from './api'

export type Field = {
  name: string
  label: string
  hint?: string
  kind: 'text' | 'long' | 'photo' | 'audio' | 'when' | 'tell' | 'day' | 'link' | 'email' | 'phone' | 'yes' | 'programme' | 'episode' | 'people' | 'links'
  required?: boolean
  max?: number
  /** A cover: cut to a square JPG, because podcast apps want that */
  square?: boolean
  /** The smallest a picture may be, in pixels */
  least?: number
  /** A recording that can be cut and get music in its breaks */
  editor?: boolean
  /** The file's name fills in the name */
  names?: boolean
}
/** What an area of the admin is called, and how its rows look and are edited */
export type Section = {
  path: string
  name: string
  hint: string
  Icon: LucideIcon
  color: string
  group: (typeof groups)[number]
  /** Only for the areas that are a plain list: its name in api/admin.php */
  list?: string
  one?: string
  fields?: Field[]
  /** Behind "More choices" */
  more?: Field[]
  start?: Partial<Row>
  title?: (row: Row) => string
  line?: (row: Row, programmes: Map<number, string>) => string
  picture?: string
  badge?: (row: Row) => { text: string; good?: boolean }
  /** The list cannot grow or shrink */
  fixed?: boolean
  /** Has a place in the order, moved with arrows */
  sorted?: boolean
}

export const groups = ['Every day', 'On the site', 'The station'] as const

const picture = 'Any photo is fine. We make it the right size.'

export const sections: Section[] = [
  {
    path: 'episodes', list: 'episodes', name: 'Episodes', one: 'episode', hint: 'Add a recording for people to hear', Icon: Headphones, color: '#b45309', group: 'Every day',
    start: { published: 0 },
    title: (r) => r.title,
    line: (r, programmes) => `${programmes.get(r.programme_id) ?? ''} • ${clock(r.seconds)}`,
    picture: 'cover',
    badge: (r) => (!r.published ? { text: 'Only you can see it' } : r.published_at.slice(0, 16) > stationNow() ? { text: `Comes out ${niceDate(r.published_at)}` } : { text: 'On the site', good: true }),
    fields: [
      { name: 'audio', label: 'The recording', kind: 'audio', required: true, editor: true },
      { name: 'title', label: 'What is it called?', kind: 'text', required: true, max: 200 },
      { name: 'programme_id', label: 'Which programme is it for?', kind: 'programme', required: true },
      { name: 'notes', label: 'What is it about?', hint: 'People search with these words. Write things like healing, marriage, or the guest’s name.', kind: 'long', required: true, max: 16000 },
      { name: 'published', label: 'When can people hear it?', kind: 'when' },
    ],
    more: [
      { name: 'cover', label: 'A picture for this episode', hint: `If you add none, we use the programme’s picture. ${picture}`, kind: 'photo', square: true },
      { name: 'announced', label: 'Email the waitlist when it comes out', kind: 'tell' },
      { name: 'links', label: 'Links to this episode on other apps', kind: 'links' },
      { name: 'transcript', label: 'All the words people say in it', hint: 'For people who cannot hear, or want to read along.', kind: 'long', max: 500000 },
      { name: 'slug', label: 'The end of its link', hint: 'We make this from the title. If you change it later, links people already have will stop working.', kind: 'text', max: 100 },
    ],
  },
  { path: 'messages', name: 'Messages', hint: 'What people wrote to you', Icon: MailOpen, color: '#1d4ed8', group: 'Every day' },
  { path: 'comments', name: 'Comments', hint: 'What people say about your episodes', Icon: MessageCircle, color: '#be123c', group: 'Every day' },
  { path: 'flyer', name: 'Make a flyer', hint: 'A picture to share on WhatsApp', Icon: Image, color: '#c2410c', group: 'Every day' },
  { path: 'write', name: 'Write an email', hint: 'To one person, or a newsletter to everyone', Icon: PenLine, color: '#0f766e', group: 'Every day' },
  {
    path: 'programmes', list: 'programmes', name: 'Programmes', one: 'programme', hint: 'The shows you make', Icon: Mic, color: '#7c3aed', group: 'On the site', sorted: true,
    start: { active: 1, cover: 'station' },
    title: (r) => r.name,
    line: (r) => r.line,
    picture: 'cover',
    badge: (r) => (r.active ? { text: 'On', good: true } : { text: 'Off' }),
    fields: [
      { name: 'name', label: 'What is it called?', kind: 'text', required: true, max: 100 },
      { name: 'line', label: 'What is it, in one sentence?', kind: 'text', max: 255 },
      { name: 'cover', label: 'Square picture', hint: picture, kind: 'photo', square: true, required: true },
      { name: 'photo', label: 'Tall photo for the home page', hint: 'If you add none, the programme goes under “There is more to hear”.', kind: 'photo' },
      { name: 'need', label: 'Who is it for?', hint: 'Such as “I need prayer”. It then shows under “What do you need to hear today?”.', kind: 'text', max: 100 },
      { name: 'active', label: 'Show it on the site', hint: 'If you turn this off, all its episodes are hidden too.', kind: 'yes' },
    ],
  },
  {
    path: 'events', list: 'events', name: 'Events', one: 'event', hint: 'Special days, and who is coming', Icon: CalendarDays, color: '#b91c1c', group: 'On the site',
    start: { signup: 0 },
    title: (r) => r.name,
    line: (r) => [niceDate(r.date), r.place].filter(Boolean).join(' • '),
    badge: (r) => (r.date < stationNow().slice(0, 10) ? { text: 'Over' } : { text: 'Coming', good: true }),
    fields: [
      { name: 'name', label: 'What is it called?', kind: 'text', required: true, max: 150 },
      { name: 'date', label: 'Which day?', kind: 'day', required: true },
      { name: 'text', label: 'What happens?', kind: 'long', required: true, max: 500 },
      { name: 'verse', label: 'Bible verse to read', hint: 'Such as Luke 2:11.', kind: 'text', max: 100 },
      { name: 'place', label: 'Where is it?', kind: 'text', max: 200 },
      { name: 'link', label: 'Link to find out more', kind: 'link', max: 500 },
      { name: 'signup', label: 'People can sign up', hint: 'People can tell you on the site if they are coming. You see their names here.', kind: 'yes' },
      { name: 'announced', label: 'Email the waitlist about it', hint: 'It goes out a minute after you save, and turns off by itself.', kind: 'tell' },
    ],
  },
  {
    path: 'testimonies', list: 'testimonies', name: 'Testimonies', one: 'testimony', hint: 'What real people said about us', Icon: Quote, color: '#15803d', group: 'On the site', sorted: true,
    title: (r) => r.name,
    line: (r) => r.text,
    badge: (r) => (r.agreed ? { text: 'On the site', good: true } : { text: 'Hidden. Ask them first' }),
    fields: [
      { name: 'name', label: 'Who said it?', kind: 'text', required: true, max: 100 },
      { name: 'source', label: 'Where are they from?', hint: 'Their town is enough.', kind: 'text', max: 100 },
      { name: 'text', label: 'What did they say?', hint: 'Their own words. You can make it shorter.', kind: 'long', required: true, max: 600 },
      { name: 'agreed', label: 'This is a real person, and they said yes', hint: 'They agreed to have their name and words on the website. You can only save it if they did.', kind: 'yes', required: true },
    ],
  },
  {
    path: 'bible', list: 'bible_plan', name: 'Bible plan', one: 'day', hint: 'What to read each day', Icon: BookOpen, color: '#0f766e', group: 'On the site', fixed: true,
    title: (r) => `Day ${r.id}`,
    line: (r) => r.reading,
    fields: [
      { name: 'reading', label: 'What do we read on this day?', kind: 'text', required: true, max: 200 },
      { name: 'episode_id', label: 'Is there an episode that reads it aloud?', kind: 'episode' },
    ],
  },
  { path: 'words', name: 'Words and pictures', hint: 'Change what the website says, and its colours', Icon: Type, color: '#be185d', group: 'On the site' },
  { path: 'switches', name: 'Show or hide', hint: 'Turn parts of the website on or off', Icon: ToggleRight, color: '#4338ca', group: 'On the site' },
  {
    path: 'station', list: 'site', name: 'Our station', one: 'station', hint: 'Phone, email and social media', Icon: Store, color: '#0369a1', group: 'The station', fixed: true,
    title: () => 'Our station',
    fields: [
      { name: 'whatsapp', label: 'WhatsApp number', hint: 'Everyone can see it.', kind: 'phone' },
      { name: 'email', label: 'Email', hint: 'Everyone can see it. People’s answers to your emails come here too.', kind: 'email', max: 254 },
      { name: 'story', label: 'How did it start?', kind: 'long', max: 16000 },
      { name: 'people', label: 'Who do people hear on the radio?', kind: 'people' },
      { name: 'whatsapp_channel', label: 'Our WhatsApp channel', hint: 'These links show on the site and at the bottom of every email.', kind: 'link', max: 500 },
      { name: 'instagram', label: 'Our Instagram', kind: 'link', max: 500 },
      { name: 'facebook', label: 'Our Facebook page', kind: 'link', max: 500 },
      { name: 'tiktok', label: 'Our TikTok', kind: 'link', max: 500 },
    ],
  },
  {
    path: 'podcast', list: 'site', name: 'Podcast', one: 'podcast', hint: 'Put your episodes on Spotify and Apple', Icon: Podcast, color: '#6d28d9', group: 'The station', fixed: true,
    title: () => 'Podcast',
    fields: [
      { name: 'email', label: 'Email for the apps', hint: 'They send a code to it. Everyone can see it, also on the site.', kind: 'email', max: 254 },
      { name: 'podcast_cover', label: 'Another podcast picture', hint: 'You have one already. To change it, choose a big square one: at least 1400 pixels wide and tall.', kind: 'photo', square: true, least: 1400 },
      { name: 'podcast_name', label: 'What is the show called?', hint: 'If you leave it empty, it says Worship Hour Radio.', kind: 'text', max: 100 },
      { name: 'podcast_about', label: 'What is it about?', hint: 'If you leave it empty, we use a short sentence about the station.', kind: 'long', max: 4000 },
      { name: 'spotify', label: 'Our show on Spotify', hint: 'When an app has added your show, paste its link here. A button to it then shows on the site.', kind: 'link', max: 500 },
      { name: 'applepodcasts', label: 'Our show on Apple Podcasts', kind: 'link', max: 500 },
      { name: 'amazonmusic', label: 'Our show on Amazon Music', kind: 'link', max: 500 },
      { name: 'youtube', label: 'Our YouTube channel', kind: 'link', max: 500 },
    ],
  },
  {
    path: 'waitlist', list: 'subscribers', name: 'Waitlist and newsletter', one: 'person', hint: 'Who gets your emails, and how others can join', Icon: UsersRound, color: '#c2410c', group: 'The station', fixed: true,
    title: (r) => r.email,
    line: (r) => (r.confirmed_at ? `Joined ${niceDate(r.confirmed_at)}` : 'Has not pressed the button in our email yet'),
    badge: (r) => (r.confirmed_at ? { text: 'Gets emails', good: true } : { text: 'Not yet' }),
  },
  {
    path: 'music', list: 'tracks', name: 'Music', one: 'track', hint: 'For the breaks in your episodes', Icon: Music2, color: '#be123c', group: 'The station',
    title: (r) => r.name,
    line: (r) => `${clock(r.seconds)} • ${r.licence}`,
    fields: [
      { name: 'audio', label: 'The music', hint: 'Only use music you made, or music you are allowed to use, such as from pixabay.com/music. If you are not sure, read the rules on its page.', kind: 'audio', required: true, names: true },
      { name: 'name', label: 'What is it called?', kind: 'text', required: true, max: 150 },
      { name: 'licence', label: 'Where did you get it?', hint: 'Paste the link of its page, so you can show you are allowed to use it.', kind: 'text', required: true, max: 500 },
    ],
  },
  { path: 'team', name: 'Team', hint: 'Who can sign in here', Icon: KeyRound, color: '#166534', group: 'The station' },
  { path: 'email', name: 'Email settings', hint: 'Which account sends your emails', Icon: AtSign, color: '#a21caf', group: 'The station' },
  {
    path: 'permissions', list: 'releases', name: 'Song permissions', one: 'permission', hint: 'Who said we can play their song', Icon: FileMusic, color: '#475569', group: 'The station',
    title: (r) => r.song,
    line: (r) => r.minister,
    badge: (r) => (r.signed_on ? { text: 'Signed', good: true } : { text: 'Not signed yet' }),
    fields: [
      { name: 'song', label: 'Which song?', kind: 'text', required: true, max: 200 },
      { name: 'minister', label: 'Whose song is it?', kind: 'text', required: true, max: 150 },
      { name: 'contact', label: 'How do we reach them?', kind: 'text', max: 200 },
      { name: 'signed_on', label: 'When did they sign the form?', kind: 'day' },
      { name: 'form_note', label: 'Where do you keep the form?', kind: 'text', max: 500 },
      { name: 'worldwide', label: 'They said yes to every country and every app', kind: 'yes' },
      { name: 'sync', label: 'They said yes to using it in videos', kind: 'yes' },
      { name: 'episode_id', label: 'Which episode plays it?', kind: 'episode' },
    ],
  },
]

export const section = (path: string) => sections.find((s) => s.path === path)!
