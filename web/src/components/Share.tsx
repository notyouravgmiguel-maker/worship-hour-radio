import { Check, Link2 } from 'lucide-react'
import { useState } from 'react'
import type { Episode } from '../content'
import { asset } from '../lib'
import { BrandLogo } from './BrandLogo'

const pill = 'pill border border-line hover:bg-tint'

const address = (episode: Episode) => new URL(asset(`episodes/${episode.slug}/`), location.origin).href

export const whatsappShare = (episode: Episode) => `https://wa.me/?text=${encodeURIComponent(`${episode.title}, on Worship Hour Radio: ${address(episode)}`)}`

export function Share({ episode }: { episode: Episode }) {
  const [message, setMessage] = useState('')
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
      </div>
      <p role="status" className="mt-2 min-h-6 text-slate wrap-anywhere">{message}</p>
    </div>
  )
}
