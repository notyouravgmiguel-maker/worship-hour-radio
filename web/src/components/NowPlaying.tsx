import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Episode } from '../content'
import { asset } from '../lib'
import { ListenOn } from './ListenOn'

type Props = {
  open: boolean
  episode: Episode
  playing: boolean
  status: string
  onClose: () => void
  onLeave: () => void
  children: ReactNode
}

const EASE = [0.32, 0.72, 0, 1] as const

/** The big player: the whole screen on a phone, where it is swiped down to close, and a card on larger screens. */
export function NowPlaying({ open, episode, playing, status, onClose, onLeave, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const drag = useDragControls()
  const still = useReducedMotion()
  const phone = !matchMedia('(min-width: 48rem)').matches
  const cover = asset(`covers/${episode.cover}.webp`)

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal()
  }, [open])

  const away = still ? { opacity: 0 } : phone ? { y: innerHeight } : { opacity: 0, y: 32, scale: 0.96 }
  // Only the top part and the picture move the sheet, so the slider and long text keep working
  const handle = {
    onPointerDown: (e: PointerEvent) => {
      if (phone && !still) drag.start(e)
    },
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Now playing"
      onCancel={(e) => {
        e.preventDefault() // let the closing animation finish first
        onClose()
      }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden overscroll-contain bg-transparent text-white backdrop:bg-transparent"
    >
      <AnimatePresence onExitComplete={() => dialog.current?.close()}>
        {open && (
          <motion.div key="now" className="absolute inset-0 grid md:place-items-center md:p-6" exit={{ opacity: 1, transition: { duration: 0.3 } }}>
            <motion.div
              onClick={onClose}
              className="absolute inset-0 touch-none bg-black/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            />
            <motion.div
              initial={away}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ ...away, transition: { duration: 0.28, ease: EASE } }}
              transition={{ duration: 0.45, ease: EASE }}
              drag="y"
              dragListener={false}
              dragControls={drag}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 1 }}
              onDragEnd={(_, { offset, velocity }) => {
                if (offset.y > 140 || velocity.y > 500) onClose()
              }}
              className="relative isolate flex min-h-0 w-full flex-col overflow-hidden bg-ink md:max-h-full md:max-w-4xl md:rounded-3xl md:shadow-2xl"
            >
              {/* The cover's own colours, out of focus and slowly moving while it plays */}
              <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
                <img src={cover} alt="" className="size-full animate-drift object-cover opacity-70 blur-3xl saturate-150 motion-reduce:animate-none" style={{ animationPlayState: playing ? 'running' : 'paused' }} />
                <div className="absolute inset-0 bg-linear-to-b from-ink/45 to-ink/90" />
              </div>

              <div {...handle} className="flex shrink-0 touch-none items-center justify-between px-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:touch-auto md:px-5 md:pt-4">
                <button type="button" onClick={onClose} aria-label="Close the big player" className="grid size-12 cursor-pointer place-items-center rounded-full transition hover:bg-white/10 active:scale-95">
                  <ChevronDown size={28} aria-hidden />
                </button>
                <span aria-hidden className="h-1.5 w-11 rounded-full bg-white/40 md:hidden" />
                <Link to={`/episodes/${episode.slug}/`} replace className="flex min-h-12 items-center rounded-full px-3 font-semibold transition hover:bg-white/10">Details</Link>
              </div>

              <div className="grid min-h-0 flex-1 content-evenly gap-5 overflow-y-auto overscroll-contain [scrollbar-width:none] px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:content-center md:items-center md:gap-10 md:px-10 md:pt-2 md:pb-10">
                <div {...handle} className="touch-none md:touch-auto">
                  <motion.img
                    src={cover}
                    alt=""
                    width={640}
                    height={640}
                    draggable={false}
                    className="mx-auto aspect-square w-[min(100%,max(8rem,calc(100svh-30rem)))] rounded-3xl shadow-[0_24px_60px_rgb(0_0_0/0.5)] md:w-full"
                    initial={false}
                    animate={{ scale: playing || still ? 1 : 0.88 }}
                    transition={{ type: 'spring', duration: 0.6, bounce: 0.25 }}
                  />
                </div>
                <div className="mx-auto w-full max-w-md">
                  <h2 className="line-clamp-3 text-2xl leading-tight wrap-anywhere sm:text-3xl">{episode.title}</h2>
                  <p role="status" className="mt-1.5 text-lg text-white/80">{status}</p>
                  {children}
                  <ListenOn episode={episode} onLeave={onLeave} className="mt-6 border-t border-white/20 pt-4" />
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  )
}
