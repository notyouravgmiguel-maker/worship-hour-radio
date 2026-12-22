import { useRef, useState } from 'react'
import { Player } from './components/Player'
import type { Episode } from './content'
import { Home } from './pages/Home'

export default function App() {
  const audio = useRef<HTMLAudioElement>(null)
  const [current, setCurrent] = useState<Episode | null>(null)
  const [playing, setPlaying] = useState(false)

  function toggle(episode: Episode) {
    if (current?.slug !== episode.slug) return setCurrent(episode)
    if (audio.current?.error) audio.current.load() // autoplays once it recovers
    else if (audio.current?.paused) void audio.current.play()
    else audio.current?.pause()
  }

  function close() {
    setCurrent(null)
    setPlaying(false)
  }

  return (
    <>
      <Home playingSlug={playing ? current?.slug : undefined} onToggle={toggle} />
      {current && <Player ref={audio} episode={current} onPlaying={setPlaying} onClose={close} />}
    </>
  )
}
