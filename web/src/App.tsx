import { useLayoutEffect, useRef, useState } from 'react'
import { createBrowserRouter, Outlet, ScrollRestoration, useLocation, useNavigationType, useOutletContext } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { OutlineFooter } from '@/components/ui/outline-footer'
import { Dock, tabOf } from './components/Dock'
import { Header } from './components/Header'
import { Player, savePosition } from './components/Player'
import { linked, type Episode } from './content'
import { asset } from './lib'
import { About } from './pages/About'
import { BiblePlan } from './pages/BiblePlan'
import { EpisodePage } from './pages/EpisodePage'
import { Episodes } from './pages/Episodes'
import { Events } from './pages/Events'
import { FormPage } from './pages/FormPage'
import { Home } from './pages/Home'
import { More } from './pages/More'
import { NotFound } from './pages/NotFound'
import { Waitlist } from './pages/Waitlist'

export type PlayerControls = { playingSlug?: string; toggle: (episode: Episode) => void }

export const usePlayer = () => useOutletContext<PlayerControls>()

/** Around every page, and never rebuilt between them: that is what keeps the sound going. */
function Layout() {
  const audio = useRef<HTMLAudioElement>(null)
  const main = useRef<HTMLElement>(null)
  const [current, setCurrent] = useState<Episode | null>(null)
  const [playing, setPlaying] = useState(false)
  const { pathname } = useLocation()
  const back = useNavigationType() === 'POP'
  const shown = useRef(pathname)

  useLayoutEffect(() => {
    const from = shown.current
    shown.current = pathname
    if (from === pathname) return
    // Tell keyboard and screen reader users that the page changed
    main.current?.focus({ preventScroll: true })
    // On a phone the new page comes from the side its tab is on, or from the right when going deeper
    if (!matchMedia('(max-width: 47.99rem) and (prefers-reduced-motion: no-preference)').matches) return
    const step = tabOf(pathname) - tabOf(from)
    const side = Math.sign(step) || (back ? -1 : 1)
    main.current?.animate([{ opacity: 0, transform: `translateX(${side * 28}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
  }, [pathname])

  function toggle(episode: Episode) {
    const el = audio.current!
    if (current?.slug !== episode.slug) {
      if (current && el.currentTime) savePosition(current.slug, el.ended ? undefined : el.currentTime)
      setCurrent(episode)
      el.src = asset(episode.audio)
    } else if (el.error) {
      el.load()
    } else if (!el.paused) {
      return el.pause()
    }
    el.play().catch(() => {}) // a failed load is reported by the player's onError
  }

  function close() {
    const el = audio.current!
    if (current && el.currentTime) savePosition(current.slug, el.ended ? undefined : el.currentTime)
    el.pause()
    el.removeAttribute('src')
    el.load()
    setCurrent(null)
    setPlaying(false)
  }

  return (
    <>
      {/* A first load has the key "default" on every page, so use the path there */}
      <ScrollRestoration getKey={(l) => (l.key === 'default' ? l.pathname : l.key)} />
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          main.current?.focus()
        }}
        className="pill fixed top-3 left-3 z-40 -translate-y-24 bg-white text-ink focus:translate-y-0"
      >
        Skip to content
      </a>
      <Header current={current} playingSlug={playing ? current?.slug : undefined} toggle={toggle} />
      <main ref={main} id="main" tabIndex={-1} className="overflow-x-clip outline-none max-md:min-h-svh max-md:pb-(--bottom)">
        <Outlet context={{ playingSlug: playing ? current?.slug : undefined, toggle } satisfies PlayerControls} />
      </main>
      <OutlineFooter />
      {/* Floats over the page on a phone, where main leaves room for it. Its gaps let taps through. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 *:pointer-events-auto max-md:pb-[env(safe-area-inset-bottom)] md:sticky">
        <Player audio={audio} episode={current} playing={playing} onPlaying={setPlaying} onToggle={toggle} onClose={close} />
        <Dock />
      </div>
    </>
  )
}

const router = createBrowserRouter(
  [
    {
      element: <Layout />,
      children: [
        { path: '/', element: <Home /> },
        { path: '/episodes', element: <Episodes /> },
        { path: '/episodes/:slug', element: <EpisodePage /> },
        linked('/events/') && { path: '/events', element: <Events /> },
        linked('/bible-plan/') && { path: '/bible-plan', element: <BiblePlan /> },
        { path: '/about', element: <About /> },
        { path: '/more', element: <More /> },
        linked('/testimony/') && { path: '/testimony', element: <FormPage key="testimony" kind="testimony" /> },
        linked('/prayer/') && { path: '/prayer', element: <FormPage key="prayer" kind="prayer" /> },
        linked('/journey/') && { path: '/journey', element: <FormPage key="journey" kind="journey" /> },
        linked('/waitlist/') && { path: '/waitlist', element: <Waitlist /> },
        { path: '*', element: <NotFound /> },
      ].filter((route) => route !== false),
    },
  ],
  { basename: import.meta.env.BASE_URL },
)

export default function App() {
  return <RouterProvider router={router} />
}
