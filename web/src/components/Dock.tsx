import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { BookOpen, CalendarDays, Headphones, House, Menu } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { linked } from '../content'

const tabs = [
  { label: 'Home', to: '/', Icon: House },
  { label: 'Episodes', to: '/episodes/', Icon: Headphones },
  { label: 'Bible', to: '/bible-plan/', Icon: BookOpen },
  { label: 'Events', to: '/events/', Icon: CalendarDays },
  { label: 'More', to: '/more/', Icon: Menu },
].filter(({ to }) => linked(to))
const last = tabs.length - 1
// Reached from More, so it stays lit there
const inMore = ['/about', '/testimony', '/prayer', '/journey', '/waitlist']

/** Which tab a page belongs to, or -1 */
export const tabOf = (pathname: string) =>
  inMore.some((page) => pathname.startsWith(page)) ? last : tabs.findIndex(({ to }) => (to === '/' ? pathname === '/' : `${pathname}/`.startsWith(to)))

/** The main pages under the thumb, on phones and tablets, where they replace the menu and the footer. Tap a tab, or slide along them and let go. */
export function Dock() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const still = useReducedMotion()
  const at = tabOf(pathname)
  const bar = useRef<HTMLUListElement>(null)
  // Where the marker is, counted in tabs: 1.5 is halfway between the second and the third
  const marker = useMotionValue(Math.max(at, 0))
  const transform = useTransform(marker, (m) => `translateX(${m * 100}%)`)
  const [over, setOver] = useState<number | null>(null)
  const drag = useRef<{ from: number; finger: number; gap: number; moved: boolean } | null>(null)
  const slid = useRef(false)
  const lit = over ?? at

  const settle = (to: number) => animate(marker, to, still ? { duration: 0 } : { type: 'spring', duration: 0.45, bounce: 0.2 })
  useEffect(() => {
    if (at >= 0) settle(at)
  }, [at])

  /** The tab position under the finger */
  function under(clientX: number) {
    const { left, width } = bar.current!.getBoundingClientRect()
    return ((clientX - left) / width) * tabs.length - 0.5
  }
  function place() {
    if (!drag.current) return
    const wanted = drag.current.finger + drag.current.gap
    const inside = Math.min(Math.max(wanted, 0), last)
    marker.set(inside + (wanted - inside) * 0.15) // gives a little past the ends
  }

  function down(e: PointerEvent) {
    slid.current = false
    if (e.isPrimary && e.button === 0) drag.current = { from: e.clientX, finger: 0, gap: 0, moved: false }
  }
  function move(e: PointerEvent<HTMLUListElement>) {
    const d = drag.current
    if (!d || !e.isPrimary) return
    if (!d.moved) {
      if (Math.abs(e.clientX - d.from) < 8) return // still a tap
      d.moved = slid.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
      marker.stop()
      d.gap = marker.get() - under(e.clientX)
      // The marker catches up with the finger, then stays exactly under it
      animate(d.gap, 0, { duration: 0.16, ease: 'easeOut', onUpdate: (gap) => { if (drag.current === d) { d.gap = gap; place() } } })
    }
    d.finger = under(e.clientX)
    place()
    const next = Math.min(Math.max(Math.round(d.finger), 0), last)
    if (next !== over) {
      setOver(next)
      if (over !== null) navigator.vibrate?.(8)
    }
  }
  function up(e: PointerEvent) {
    const d = drag.current
    drag.current = null
    if (!d?.moved) return
    setOver(null)
    const to = e.type === 'pointerup' ? Math.min(Math.max(Math.round(under(e.clientX)), 0), last) : at
    if (to === at || to < 0) settle(Math.max(at, 0))
    else navigate(tabs[to].to)
  }

  return (
    <nav aria-label="Main pages" className="frosted relative mx-3 mb-3 sm:mx-auto sm:max-w-xl rounded-[1.75rem] border border-fg/10 bg-card/75 p-1.5 text-fg shadow-[0_8px_30px_rgb(0_0_0/0.22)] md:hidden">
      <ul
        ref={bar}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClickCapture={(e) => {
          // Letting go after a slide is not a tap on the tab where it began
          if (slid.current) {
            e.preventDefault()
            e.stopPropagation()
            slid.current = false
          }
        }}
        className="relative grid touch-none select-none"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      >
        <motion.li
          aria-hidden
          className={`absolute inset-y-0 left-0 rounded-[1.375rem] bg-amber transition-opacity duration-150 ${lit < 0 ? 'opacity-0' : ''}`}
          style={{ transform, width: `${100 / tabs.length}%` }}
        />
        {tabs.map(({ label, to, Icon }, i) => (
          <li key={to} className="relative">
            <Link
              to={to}
              draggable={false}
              aria-current={i === at ? 'page' : undefined}
              className={`flex h-13 flex-col items-center justify-center gap-0.5 rounded-[1.375rem] text-xs font-semibold transition-colors duration-150 [-webkit-touch-callout:none] ${i === lit ? 'text-ink' : ''}`}
            >
              <Icon size={22} strokeWidth={i === lit ? 2.4 : 2} aria-hidden className={`transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${i === lit ? '-translate-y-px scale-112' : ''}`} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
