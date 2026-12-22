import { X } from 'lucide-react'
import { useState, type Ref } from 'react'
import type { Episode } from '../content'

type Props = {
  ref: Ref<HTMLAudioElement>
  episode: Episode
  onPlaying: (playing: boolean) => void
  onClose: () => void
}

// shortcut: native audio controls, replace with the custom player (speed, resume) in Phase 4.
export function Player({ ref, episode, onPlaying, onClose }: Props) {
  const [failed, setFailed] = useState<string>()

  return (
    <section data-player aria-label="Audio player" className="sticky bottom-0 z-30 border-t border-white/10 bg-ink text-white">
      <div className="wrap grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 py-3 md:grid-cols-[auto_1fr_minmax(0,26rem)_auto]">
        <img src={episode.photo} alt="" width={48} height={48} className="size-12 rounded-lg object-cover" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{episode.title}</p>
          <p role="status" className="truncate text-sm text-white/70">
            {failed === episode.slug ? 'Could not load. Try again.' : episode.programme}
          </p>
        </div>
        <audio
          key={episode.slug}
          ref={ref}
          src={episode.audio}
          controls
          autoPlay
          onPlay={() => onPlaying(true)}
          onPause={() => onPlaying(false)}
          onLoadedData={() => setFailed(undefined)}
          onError={() => {
            setFailed(episode.slug)
            onPlaying(false)
          }}
          className="order-last col-span-3 h-10 w-full scheme-dark md:order-none md:col-span-1"
        />
        <button type="button" onClick={onClose} aria-label="Close player" className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-white/10">
          <X size={20} aria-hidden />
        </button>
      </div>
    </section>
  )
}
