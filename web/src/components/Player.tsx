import { ChevronUp, Pause, Play, RotateCcw, RotateCw, X } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { Episode } from '../content'
import { asset, clock, load, save } from '../lib'
import { BrandLogo } from './BrandLogo'
import { NowPlaying } from './NowPlaying'
import { whatsappShare } from './Share'

type Props = {
  audio: RefObject<HTMLAudioElement | null>
  episode: Episode | null
  playing: boolean
  onPlaying: (playing: boolean) => void
  onToggle: (episode: Episode) => void
  onClose: () => void
}

const BACK = 15
const FORWARD = 30
const speeds = [1, 1.25, 1.5, 2, 0.75]
const round = 'grid shrink-0 cursor-pointer place-items-center rounded-full text-white/85 transition hover:bg-white/10 hover:text-white active:scale-95'

/** Remembers how far each episode got. Leave seconds out once it has been heard to the end. */
export function savePosition(slug: string, seconds?: number) {
  save('positions', { ...load<Record<string, number>>('positions', {}), [slug]: seconds })
}

export function Player({ audio, episode, playing, onPlaying, onToggle, onClose }: Props) {
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [failed, setFailed] = useState(false)
  const [speed, setSpeed] = useState(() => load('speed', 1))
  // Where the slider is being dragged to; the sound follows on release, not at every step on the way
  const [scrub, setScrub] = useState<number | null>(null)
  const dragging = useRef(false)
  const lastSaved = useRef(0)
  const shown = scrub ?? time

  // The big player is a step in the browser's history, so the phone's back button closes it
  const navigate = useNavigate()
  const { pathname, search, state } = useLocation()
  const asked = state?.player === true
  const big = asked && episode !== null
  const leaving = useRef(false)
  useEffect(() => {
    leaving.current = false
    // After a reload nothing is playing: forget the step, or the next episode would open big
    if (asked && !episode) navigate({ pathname, search }, { replace: true, preventScrollReset: true })
  }, [asked, episode])
  function expand() {
    navigate({ pathname, search }, { state: { player: true }, preventScrollReset: true })
  }
  function shrink() {
    if (!big || leaving.current) return // a second tap must not leave the page
    leaving.current = true
    navigate(-1)
  }

  function seek(to: number) {
    const el = audio.current
    if (el && Number.isFinite(el.duration)) el.currentTime = Math.min(Math.max(to, 0), el.duration)
  }
  function drop() {
    dragging.current = false
    if (scrub !== null) seek(scrub)
    setScrub(null)
  }
  const skip = (by: number) => seek((audio.current?.currentTime ?? 0) + by)

  // The browser returns to defaultPlaybackRate whenever a new episode loads
  useEffect(() => {
    const el = audio.current
    if (el) el.defaultPlaybackRate = el.playbackRate = speed
  }, [audio, speed])

  // Title, artwork and buttons on the phone's lock screen
  useEffect(() => {
    if (!episode || !('mediaSession' in navigator)) return
    const session = navigator.mediaSession
    session.metadata = new MediaMetadata({
      title: episode.title,
      artist: episode.programme,
      album: 'Worship Hour Radio',
      artwork: [{ src: asset(`covers/${episode.cover}.jpg`), sizes: '1400x1400', type: 'image/jpeg' }],
    })
    const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => void audio.current?.play()],
      ['pause', () => audio.current?.pause()],
      ['seekbackward', () => skip(-BACK)],
      ['seekforward', () => skip(FORWARD)],
      ['seekto', (e) => seek(e.seekTime ?? 0)],
    ]
    for (const [action, handler] of actions) {
      try {
        session.setActionHandler(action, handler)
      } catch {
        // This browser does not know the action
      }
    }
    return () => {
      session.metadata = null
      for (const [action] of actions) {
        try {
          session.setActionHandler(action, null)
        } catch {
          // As above
        }
      }
    }
  }, [episode])

  const status = failed ? 'Could not load. Try again.' : episode?.programme

  const slider = (className: string) => (
    <input
      type="range"
      min={0}
      max={duration || 1}
      step="any"
      value={shown}
      disabled={!duration}
      onPointerDown={() => {
        dragging.current = true
      }}
      onPointerUp={drop}
      onPointerCancel={drop}
      onChange={(e) => {
        if (dragging.current) setScrub(e.target.valueAsNumber)
        else seek(e.target.valueAsNumber)
      }}
      aria-label="Position"
      aria-valuetext={`${clock(shown)} of ${clock(duration)}`}
      className={`seek ${className}`}
      style={{ '--played': `${duration ? (shown / duration) * 100 : 0}%` } as CSSProperties}
    />
  )

  const jump = (by: number, label: string, large: boolean) => {
    const Icon = by < 0 ? RotateCcw : RotateCw
    return (
      <button type="button" onClick={() => skip(by)} aria-label={label} className={`${round} ${large ? 'size-14' : 'size-11'}`}>
        <span className="relative grid place-items-center">
          <Icon size={large ? 40 : 30} strokeWidth={1.5} aria-hidden />
          <span aria-hidden className={`absolute font-bold ${large ? 'text-xs' : 'text-[0.625rem]'}`}>{Math.abs(by)}</span>
        </span>
      </button>
    )
  }

  const buttons = (large: boolean) => {
    const Icon = playing ? Pause : Play
    return (
      <>
        {jump(-BACK, `Back ${BACK} seconds`, large)}
        <button
          type="button"
          onClick={() => episode && onToggle(episode)}
          aria-label={playing ? 'Pause' : 'Play'}
          className={`grid shrink-0 cursor-pointer place-items-center rounded-full bg-amber text-ink transition hover:bg-white active:scale-95 ${large ? 'size-18' : 'size-12'}`}
        >
          <Icon size={large ? 32 : 22} fill="currentColor" strokeWidth={playing ? 0 : 2} className={playing ? '' : 'translate-x-px'} aria-hidden />
        </button>
        {jump(FORWARD, `Forward ${FORWARD} seconds`, large)}
      </>
    )
  }

  const speedButton = (
    <button
      type="button"
      onClick={() => {
        const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length]
        setSpeed(next)
        save('speed', next)
      }}
      aria-label={`Playback speed: ${speed} times. Change`}
      className={`${round} h-11 w-13 text-sm font-semibold tabular-nums ${speed === 1 ? '' : 'text-amber'}`}
    >
      {speed}×
    </button>
  )

  return (
    <>
      {/* Always present, so the first tap can start it: phones block sound that starts later */}
      <audio
        ref={audio}
        preload="none"
        onPlay={() => onPlaying(true)}
        onPause={(e) => {
          onPlaying(false)
          if (episode) savePosition(episode.slug, e.currentTarget.currentTime)
        }}
        onLoadStart={() => {
          setFailed(false)
          setTime(0)
          setScrub(null)
          setDuration(0)
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget
          setDuration(Number.isFinite(el.duration) ? el.duration : 0)
          const from = episode && load<Record<string, number>>('positions', {})[episode.slug]
          lastSaved.current = from || 0
          if (from) el.currentTime = from
        }}
        onTimeUpdate={(e) => {
          const now = e.currentTarget.currentTime
          setTime(now)
          if (episode && Math.abs(now - lastSaved.current) >= 5) {
            lastSaved.current = now
            savePosition(episode.slug, now)
          }
        }}
        onEnded={() => {
          onPlaying(false)
          if (episode) savePosition(episode.slug)
        }}
        onError={() => {
          setFailed(true)
          onPlaying(false)
        }}
      />
      {episode && (
        <section
          data-player
          aria-label="Audio player"
          className="sticky bottom-0 z-30 bg-ink text-white shadow-[0_-8px_30px_rgb(0_0_0/0.25)] transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none starting:translate-y-full"
        >
          {slider('absolute inset-x-0 top-0 -translate-y-1/2')}
          <div className="wrap grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 pt-3 pb-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:pb-3">
            <button type="button" onClick={expand} aria-haspopup="dialog" aria-label={`Open the big player: ${episode.title}`} className="group flex min-w-0 cursor-pointer items-center gap-3 text-left">
              <span className="relative shrink-0 overflow-hidden rounded-lg">
                <img src={asset(`covers/${episode.cover}.webp`)} alt="" width={48} height={48} className="size-12" />
                <span className="absolute inset-0 grid place-items-center bg-black/55 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  <ChevronUp size={26} aria-hidden />
                </span>
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{episode.title}</span>
                <span className="block truncate text-sm text-white/70">{status}</span>
              </span>
            </button>
            <div className="order-last col-span-2 mx-auto flex w-full max-w-sm items-center justify-between gap-2 md:order-none md:col-span-1 md:w-auto md:gap-3">
              <span className="w-14 text-sm text-white/70 tabular-nums">{clock(shown)}</span>
              {buttons(false)}
              <span className="w-14 text-right text-sm text-white/70 tabular-nums">{clock(duration)}</span>
            </div>
            <div className="flex items-center justify-end gap-1">
              <span className="hidden md:block">{speedButton}</span>
              <button type="button" onClick={expand} aria-label="Open the big player" aria-haspopup="dialog" className={`${round} size-11 md:hidden`}>
                <ChevronUp size={22} aria-hidden />
              </button>
              <button type="button" onClick={onClose} aria-label="Close player" className={`${round} size-11`}>
                <X size={20} aria-hidden />
              </button>
            </div>
          </div>
        </section>
      )}
      {episode && (
        <NowPlaying open={big} episode={episode} playing={playing} status={status!} onClose={shrink} onLeave={() => audio.current?.pause()}>
          {slider('mt-5')}
          <div className="flex justify-between text-sm text-white/80 tabular-nums">
            <span>{clock(shown)}</span>
            <span>{clock(duration)}</span>
          </div>
          <div className="-mx-2 mt-4 flex items-center justify-between">
            {speedButton}
            {buttons(true)}
            <a href={whatsappShare(episode)} target="_blank" rel="noreferrer" aria-label="Share on WhatsApp" className={`${round} h-11 w-13`}>
              <BrandLogo brand="whatsapp" className="size-7" />
            </a>
          </div>
        </NowPlaying>
      )}
    </>
  )
}
