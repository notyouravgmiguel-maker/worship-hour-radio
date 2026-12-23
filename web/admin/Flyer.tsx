import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { FlyerCard, PickPhoto } from '../src/components/FlyerCard'
import { episodePoster, posterPhoto, styles, type Flyer as What, type Style } from '../src/flyer'
import { asset } from '../src/lib'
import { niceDate, rowsOf, stationNow, useLoad } from './api'
import { section } from './sections'
import { Top, Waiting } from './Shell'

const colors: Record<Style, string> = { photo: 'linear-gradient(#1d4ed8 30%,#0c1424 75%,#f4b613 75%)', paper: 'linear-gradient(135deg,#263e74 35%,#f3f2ee 35% 65%,#263e74 65%)', city: 'linear-gradient(#f0605f 50%,#ffe135 50% 70%,#121212 70%)', red: 'linear-gradient(#ecd3c8 25%,#7d1420 25%)', bold: 'linear-gradient(135deg,#f7a30a 60%,#d9141f 60%)' }
type Texts = Pick<What, 'kicker' | 'title' | 'detail'> & { photo: string; play?: boolean }

/** Quick pictures for WhatsApp and Instagram, filled in from an episode or event */
export function Flyer() {
  const [params, setParams] = useSearchParams()
  const { data, error, reload } = useLoad(async () => {
    const [episodes, events, programmes] = await Promise.all([rowsOf('episodes'), rowsOf('events'), rowsOf('programmes')])
    return { episodes, events, programmes }
  })
  const [style, setStyle] = useState<Style>('photo')
  const [changes, setChanges] = useState<Partial<Texts>>({})
  if (!data) return <><Top of={section('flyer')} /><Waiting error={error} retry={reload} /></>

  const site = `${location.host}${asset('')}`.replace(/\/$/, '')
  const episode = data.episodes.find((e) => String(e.id) === params.get('episode'))
  const event = data.events.find((e) => String(e.id) === params.get('event'))
  const programme = data.programmes.find((p) => p.id === episode?.programme_id)
  const texts: Texts = {
    ...(episode ? episodePoster(episode.title, programme?.name ?? '', episode.published_at.replace(' ', 'T'), posterPhoto(episode.cover || programme?.cover || 'station'))
      : event ? { kicker: 'You are invited', title: event.name, detail: [niceDate(event.date), event.place].filter(Boolean).join('\n'), photo: asset('photos/singer.webp') }
        : { kicker: 'Join us', title: 'To speak LIFE to the world', detail: `Listen free at\n${site}`, photo: asset('photos/host.webp'), play: true }),
    ...changes,
  }
  const today = stationNow().slice(0, 10)
  const set = (name: Exclude<keyof Texts, 'play'>) => (value: string) => setChanges((old) => ({ ...old, [name]: value }))

  return (
    <>
      <Top of={section('flyer')} />
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid content-start gap-6">
          <div>
            <label htmlFor="about" className="text-lg font-bold">What is it about?</label>
            <select
              id="about"
              value={episode ? `episode=${episode.id}` : event ? `event=${event.id}` : ''}
              onChange={(e) => {
                setChanges({})
                setParams(e.target.value, { replace: true })
              }}
              className="field"
            >
              <option value="">Something else</option>
              <optgroup label="Episodes">{data.episodes.filter((e, i) => i < 30 || e === episode).map((e) => <option key={e.id} value={`episode=${e.id}`}>{e.title}</option>)}</optgroup>
              <optgroup label="Events">{data.events.filter((e) => e.date >= today || e === event).map((e) => <option key={e.id} value={`event=${e.id}`}>{e.name}</option>)}</optgroup>
            </select>
          </div>
          <fieldset>
            <legend className="text-lg font-bold">Which look?</legend>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(Object.keys(styles) as Style[]).map((key) => (
                <label key={key} className="cursor-pointer rounded-2xl border-2 border-line p-2 text-center font-semibold transition-colors hover:bg-tint has-checked:border-amber has-checked:bg-amber has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-(--focus)">
                  <input type="radio" name="style" checked={style === key} onChange={() => setStyle(key)} className="sr-only" />
                  <span aria-hidden className="mb-1.5 block h-14 rounded-xl" style={{ background: colors[key] }} />
                  {styles[key]}
                </label>
              ))}
            </div>
          </fieldset>
          <div><label htmlFor="kicker" className="text-lg font-bold">Small words on top</label><input id="kicker" maxLength={60} value={texts.kicker} onChange={(e) => set('kicker')(e.target.value)} className="field" /></div>
          <div><label htmlFor="title" className="text-lg font-bold">Big words</label><textarea id="title" rows={2} maxLength={150} value={texts.title} onChange={(e) => set('title')(e.target.value)} className="field" /></div>
          <div><label htmlFor="detail" className="text-lg font-bold">Words at the bottom</label><textarea id="detail" rows={2} maxLength={150} value={texts.detail} onChange={(e) => set('detail')(e.target.value)} className="field" /></div>
          {style !== 'paper' && <PickPhoto label="Use another photo" pick={set('photo')} />}
        </div>
        <div className="mx-auto w-full max-w-sm lg:sticky lg:top-6 lg:self-start"><FlyerCard of={{ style, ...texts }} link={episode && new URL(asset(`episodes/${episode.slug}/`), location.origin).href} /></div>
      </div>
    </>
  )
}
