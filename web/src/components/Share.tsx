import { Check, Image, Link2 } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import type { Episode } from '../content'
import { asset } from '../lib'
import { BrandLogo } from './BrandLogo'

// Only fetched by people who want a poster
const Poster = lazy(() => import('./Poster'))

const pill = 'pill border border-line hover:bg-tint'

const address = (episode: Episode) => new URL(asset(`episodes/${episode.slug}/`), location.origin).href

export const whatsappShare = (episode: Episode) => `https://wa.me/?text=${encodeURIComponent(`${episode.title}, on Worship Hour Radio: ${address(episode)}`)}`

export function Share({ episode }: { episode: Episode }) {
  const [message, setMessage] = useState('')
  const [poster, setPoster] = useState(false)
  const url = address(episode)

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('Link copied')
    } catch {
      setMessage(url) // the browser refused: show it so it can be copied by hand
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <a href={whatsappShare(episode)} target="_blank" rel="noreferrer" className={pill}>
          <BrandLogo brand="whatsapp" className="size-5" /> Share on WhatsApp
        </a>
        <button type="button" onClick={copy} className={pill}>
          {message === 'Link copied' ? <Check size={18} aria-hidden /> : <Link2 size={18} aria-hidden />} Copy link
        </button>
        <button type="button" aria-expanded={poster} onClick={() => setPoster(!poster)} className={pill}><Image size={18} aria-hidden /> {poster ? 'Hide the poster' : 'Share a poster'}</button>
      </div>
      <p role="status" className="mt-2 min-h-6 text-slate wrap-anywhere">{message}</p>
      {poster && <Suspense><Poster episode={episode} link={url} /></Suspense>}
    </div>
  )
}
