import { AnimatePresence, motion, type Variants } from 'framer-motion'
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'

type Props = { items: string[][]; footer: ReactNode }

const MotionLink = motion.create(Link)
const EASE = [0.65, 0.01, 0.05, 0.99] as const
const layers = ['bg-amber', 'bg-[color-mix(in_srgb,var(--color-ink),white_15%)]', 'bg-ink']

// One drawing per link, shown behind the list while that link is active.
const shapes: ReactNode[][] = [
  // Broadcast rings
  [60, 110, 160, 210].map((r) => <circle cx="200" cy="200" r={r} fill="none" strokeWidth="22" />),
  // Sound bars
  [90, 190, 130, 300, 220, 340, 160, 240, 110].map((h, i) => (
    <path d={`M${40 + i * 40} ${200 - h / 2}v${h}`} strokeWidth="20" strokeLinecap="round" />
  )),
  // The hills
  [
    <path d="M0 330C60 200 110 110 170 120s90 120 230 190v90H0z" stroke="none" fill="currentColor" />,
    <path d="M120 400c70-150 130-170 280-130v130z" stroke="none" fill="currentColor" />,
  ],
  // The open door from the logo
  [<path d="M130 110 270 20v360L130 290z" stroke="none" fill="currentColor" />],
]

const line: Variants = {
  hidden: { y: '140%', rotate: 10 },
  show: (i: number) => ({ y: '0%', rotate: 0, transition: { duration: 0.7, ease: EASE, delay: 0.35 + i * 0.05 } }),
}

function Toggle({ open, onClick }: { open: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={open ? 'Close menu' : 'Open menu'}
      aria-haspopup={open ? undefined : 'dialog'}
      className="flex min-h-12 cursor-pointer items-center gap-3 rounded-full px-3 text-lg font-semibold text-white"
    >
      <span aria-hidden className="block h-[1.5em] overflow-hidden text-right">
        <motion.span className="block" initial={{ y: '0%' }} animate={{ y: open ? '-50%' : '0%' }} transition={{ duration: 0.6, ease: EASE }}>
          <span className="block">Menu</span>
          <span className="block">Close</span>
        </motion.span>
      </span>
      <motion.svg viewBox="0 0 16 16" className="size-5" stroke="currentColor" strokeWidth="1.6" aria-hidden initial={{ rotate: 0 }} animate={{ rotate: open ? 315 : 0 }} transition={{ duration: 0.7, ease: EASE }}>
        <path d="M8 0v16M0 8h16" />
      </motion.svg>
    </button>
  )
}

/** Side menu in a native modal dialog, which handles focus, Escape and the inert page behind it. */
export function KineticMenu({ items, footer }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(3)

  function show() {
    dialog.current?.showModal()
    setActive(3)
    setOpen(true)
  }
  const hide = () => setOpen(false)

  return (
    <>
      <Toggle open={false} onClick={show} />
      <dialog
        ref={dialog}
        aria-label="Menu"
        onCancel={(e) => {
          e.preventDefault() // let the closing animation finish first
          hide()
        }}
        className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden overscroll-contain bg-transparent text-white backdrop:bg-transparent"
      >
        <AnimatePresence onExitComplete={() => dialog.current?.close()}>
          {open && (
            <motion.div key="menu" className="absolute inset-0" exit={{ opacity: 1, transition: { duration: 0.6 } }}>
              <motion.div
                onClick={hide}
                className="absolute inset-0 bg-ink/60"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
              />
              <motion.div className="absolute inset-y-0 right-0 w-full max-w-2xl" exit={{ x: '101%' }} transition={{ duration: 0.6, ease: EASE }}>
                {layers.map((color, i) => (
                  <motion.div key={color} className={`absolute inset-0 ${color}`} initial={{ x: '101%' }} animate={{ x: '0%' }} transition={{ duration: 0.575, ease: EASE, delay: i * 0.12 }} />
                ))}
                <AnimatePresence mode="popLayout">
                  <motion.svg
                    key={active}
                    viewBox="0 0 400 400"
                    stroke="currentColor"
                    fill="none"
                    aria-hidden
                    className="absolute right-0 bottom-0 w-4/5 text-amber/15"
                    exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.2 } }}
                  >
                    {shapes[active % shapes.length].map((shape, i) => (
                      <motion.g
                        key={i}
                        style={{ transformOrigin: '200px 200px' }}
                        initial={{ opacity: 0, scale: 0.5, rotate: -10 }}
                        animate={{ opacity: 1, scale: 1, rotate: 0 }}
                        transition={{ duration: 0.6, delay: i * 0.05, ease: [0.34, 1.56, 0.64, 1] }}
                      >
                        {shape}
                      </motion.g>
                    ))}
                  </motion.svg>
                </AnimatePresence>
                <div className="relative flex h-full flex-col overflow-y-auto">
                  <div className="flex h-18 shrink-0 items-center justify-end px-2 sm:px-5">
                    <Toggle open onClick={hide} />
                  </div>
                  <nav aria-label="Main" className="my-auto py-6">
                    <ul>
                      {items.map(([label, href], i) => (
                        <li key={href} className="overflow-hidden">
                          <MotionLink
                            to={href}
                            custom={i}
                            variants={line}
                            initial="hidden"
                            animate="show"
                            onClick={hide}
                            onMouseEnter={() => setActive(i)}
                            onFocus={() => setActive(i)}
                            className="group relative block origin-left px-5 py-2 font-display text-[clamp(2.5rem,min(13vw,11svh),5.5rem)] leading-[1.15] font-extrabold tracking-tight -outline-offset-4 sm:px-10"
                          >
                            <span aria-hidden className="absolute inset-0 origin-bottom scale-y-0 bg-amber transition-transform duration-500 ease-[cubic-bezier(0.65,0.05,0,1)] group-hover:scale-y-100 group-focus-visible:scale-y-100" />
                            <span className="relative transition-colors duration-300 group-hover:text-ink group-focus-visible:text-ink">{label}</span>
                          </MotionLink>
                        </li>
                      ))}
                    </ul>
                  </nav>
                  <motion.div className="px-5 pb-8 sm:px-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7, duration: 0.5 }}>
                    {footer}
                  </motion.div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </dialog>
    </>
  )
}
