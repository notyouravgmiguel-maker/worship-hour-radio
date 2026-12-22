import { Pause, Play } from 'lucide-react'
import type { Episode } from '../content'

/** An empty label leaves a round icon button; screen readers still hear the full name. */
type Props = { episode: Episode; playing: boolean; onToggle: (episode: Episode) => void; className?: string; label?: string }

export function PlayButton({ episode, playing, onToggle, className, label = 'Play episode' }: Props) {
  const Icon = playing ? Pause : Play
  return (
    <button type="button" onClick={() => onToggle(episode)} className={className} aria-label={`${playing ? 'Pause' : 'Play'}: ${episode.title}`}>
      <Icon size={18} fill="currentColor" aria-hidden />
      {label && (playing ? 'Pause' : label)}
    </button>
  )
}
