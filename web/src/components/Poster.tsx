import { Shuffle } from 'lucide-react'
import { useState } from 'react'
import type { Episode } from '../content'
import { episodePoster, styles, type Style } from '../flyer'
import { coverImage } from '../lib'
import { FlyerCard } from './FlyerCard'

const looks = Object.keys(styles) as Style[]

/** A picture about an episode, for a status or a group */
export default function Poster({ episode, link }: { episode: Episode; link: string }) {
  const [look, setLook] = useState(0)
  return (
    <div className="mb-4 grid max-w-xs gap-4">
      <button type="button" onClick={() => setLook((look + 1) % looks.length)} className="pill border border-line hover:bg-tint"><Shuffle size={18} aria-hidden /> Another look</button>
      <FlyerCard of={{ style: looks[look], ...episodePoster(episode.title, episode.programme, episode.date, coverImage(episode)) }} link={link} />
    </div>
  )
}
