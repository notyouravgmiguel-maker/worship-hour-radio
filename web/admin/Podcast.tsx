import { Check, Copy, Download, ExternalLink, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { BrandLogo, brandName, type Brand } from '../src/components/BrandLogo'
import { asset } from '../src/lib'
import { useEffect } from 'react'
import { niceDate, rowsOf, save, stationNow, useLoad, type Row } from './api'
import { say, sorry } from './ask'
import { pictureUrl } from './fields'
import { useOverview } from './Shell'

export const copy = (text: string, note = 'Copied') => navigator.clipboard.writeText(text).then(() => say(note), () => sorry('Hold the text to copy it'))

const doors: [Brand, string][] = [
  ['spotify', 'https://creators.spotify.com/'],
  ['applepodcasts', 'https://podcastsconnect.apple.com/'],
  ['amazonmusic', 'https://podcasters.amazon.com/'],
  ['youtube', 'https://studio.youtube.com/'],
]

/** Why an episode is not in the feed. The same rules as api/rss.php */
function missing(e: Row, off: Set<number>) {
  if (!e.published) return 'Only you can see it'
  if (e.published_at.slice(0, 16) > stationNow()) return 'Comes out later, and then goes by itself'
  if (off.has(e.programme_id)) return 'Its programme is off'
  if (!/\.(mp3|m4a)$/.test(e.audio)) return 'The recording is not an MP3 or M4A'
  if (!e.bytes) return 'The recording is a link. Upload it here instead'
}

/** The feed: one address that every podcast app reads by itself, once it knows it */
export function Podcast({ site, found }: { site: Partial<Row>; found: (site: Row) => void }) {
  const { overview } = useOverview()
  const { data } = useLoad(async () => ({ episodes: await rowsOf('episodes'), off: new Set((await rowsOf('programmes')).filter((p) => !p.active).map((p) => p.id)) }))
  const feed = new URL(asset('api/rss.php'), location.href).href
  const real = data?.episodes.filter((e) => !e.slug.startsWith('sample-')) ?? []
  const left = real.flatMap((e) => missing(e, data!.off) ?? [] ).length
  // Apple lists every show with its feed, so its link fills itself in. The others have no open list
  useEffect(() => {
    if (site.applepodcasts) return
    fetch(`https://itunes.apple.com/search?media=podcast&limit=50&term=${encodeURIComponent(site.podcast_name || 'Worship Hour Radio')}`)
      .then((answer) => answer.json())
      .then(async ({ results }) => {
        const show = results.find((r: { feedUrl?: string }) => r.feedUrl === feed)
        if (!show) return
        found(await save('site', 1, { applepodcasts: show.collectionViewUrl }))
        say('Your show is on Apple Podcasts. Its button is on the site now')
      })
      .catch(() => {}) // it is asked again next time
  }, [])
  const steps = data && [
    { done: true, text: 'A podcast picture' },
    { done: Boolean(site.email), text: 'An email address. The apps send a code to it', how: 'Write it below, in step 3, and press Save.' },
    { done: real.length > left, text: 'At least one real episode', how: <Link to="/episodes/new" className="font-semibold underline underline-offset-4">Add one</Link> },
  ]
  const ready = steps?.every((s) => s.done)
  return (
    <div className="mt-8 grid gap-6">
      <section className="rounded-3xl bg-tint p-5 sm:p-7">
        <h2 className="text-2xl">1. Is it ready?</h2>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-4">
          <img src={site.podcast_cover ? pictureUrl(site.podcast_cover) : asset('podcast.jpg')} alt="Your podcast picture" width={160} height={160} className="size-28 rounded-2xl bg-line object-cover sm:size-40" />
          <ul className="grid min-w-0 flex-1 basis-64 gap-3">
            {steps?.map((s) => (
              <li key={s.text} className="flex gap-3 text-lg">
                <span className={`grid size-8 shrink-0 place-items-center rounded-full text-white ${s.done ? 'bg-[#15803d]' : 'bg-[#b45309]'}`}>{s.done ? <Check size={18} strokeWidth={3} aria-hidden /> : <TriangleAlert size={17} aria-hidden />}<span className="sr-only">{s.done ? 'Done' : 'Missing'}</span></span>
                <span><span className="font-semibold">{s.text}</span>{!s.done && 'how' in s && <span className="block text-base text-slate">{s.how}</span>}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="rounded-3xl border border-line p-5 sm:p-7">
        <h2 className="text-2xl">2. Press an app</h2>
        <p className="mt-1 text-slate">We copy your link and open the app’s page. Sign in there, say you already have a podcast, and paste the link. Do this one time for each app: new episodes then go there by themselves. If your website is getting a new address, wait for that first.</p>
        {ready === false && <p className="mt-3 font-semibold">Finish step 1 first, or the apps will say no.</p>}
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {doors.map(([brand, door]) => (
            <li key={brand}>
              <a href={site[brand] || door} target="_blank" rel="noreferrer" onClick={() => site[brand] || copy(feed, 'Link copied. Paste it there')} className="flex min-h-16 items-center gap-3 rounded-2xl bg-tint px-4 py-3 transition-colors hover:bg-line/50">
                <BrandLogo brand={brand} className="size-7 shrink-0" />
                <span className="flex-1"><span className="block text-lg leading-tight font-bold">{brandName(brand)}</span><span className="text-slate">{site[brand] ? 'Connected, with a button on the site' : overview?.feed_readers[brand] ? `Reads your episodes, last on ${niceDate(overview.feed_readers[brand])}. Paste your show’s link below` : 'Copy the link and open'}</span></span>
                {site[brand] ? <Check size={22} aria-hidden className="text-[#16a34a]" /> : <ExternalLink size={18} aria-hidden className="text-slate" />}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-5 font-semibold">Your link</p>
        <p className="mt-1 rounded-xl bg-tint p-3 font-semibold wrap-anywhere select-all">{feed}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => copy(feed)} className="pill bg-amber text-ink"><Copy size={18} aria-hidden /> Copy it</button>
          <a href={feed} target="_blank" rel="noreferrer" className="pill border border-slate hover:bg-tint">Look at it</a>
          <a href="https://www.castfeedvalidator.com/" target="_blank" rel="noreferrer" className="pill border border-slate hover:bg-tint">Test it <ExternalLink size={16} aria-hidden /></a>
        </div>
      </section>

      {data && (
        <details className="rounded-3xl border border-line">
          <summary className="cursor-pointer rounded-3xl p-5 text-lg font-bold hover:bg-tint sm:px-7">{real.length - left} of {real.length} episodes go to the apps</summary>
          <ul className="divide-y divide-line px-5 pb-4 sm:px-7">
            {real.length === 0 && <li className="pb-2 text-slate">The example episodes never go to the apps.</li>}
            {real.map((e) => {
              const why = missing(e, data.off)
              return <li key={e.id}><Link to={`/episodes/${e.id}`} className="flex min-h-14 items-center gap-3 py-2"><span className="min-w-0 flex-1"><span className="block font-semibold wrap-anywhere">{e.title}</span><span className="text-slate">{why ?? 'Goes to the apps'}</span></span>{!why && <Check size={20} aria-hidden className="text-[#16a34a]" />}</Link></li>
            })}
          </ul>
        </details>
      )}
      <section className="rounded-3xl border border-line p-5 sm:p-7">
        <h2 className="text-xl">Pictures for your pages</h2>
        <p className="mt-1 text-slate">The wide one is for the top of your YouTube or Facebook page.</p>
        <img src={asset('podcast-banner.jpg')} alt="Yellow banner: Worship Hour Radio, with a megaphone" width={2560} height={1440} loading="lazy" className="mt-4 h-auto w-full rounded-2xl bg-line" />
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={asset('podcast-banner.jpg')} download="worship-hour-banner.jpg" className="pill border border-slate hover:bg-tint"><Download size={18} aria-hidden /> Save the wide one</a>
          <a href={asset('podcast.jpg')} download="worship-hour-podcast.jpg" className="pill border border-slate hover:bg-tint"><Download size={18} aria-hidden /> Save the square one</a>
        </div>
      </section>
      <h2 className="mt-2 text-2xl">3. What the apps show</h2>
    </div>
  )
}
