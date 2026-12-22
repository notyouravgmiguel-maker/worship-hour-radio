import { useEffect, useRef, useState } from 'react'
import { createBrowserRouter, Outlet, ScrollRestoration, useLocation, useOutletContext } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { OutlineFooter } from '@/components/ui/outline-footer'
import { Header } from './components/Header'
import { Player, savePosition } from './components/Player'
import type { Episode } from './content'
import { asset } from './lib'
import { About } from './pages/About'
import { EpisodePage } from './pages/EpisodePage'
import { Episodes } from './pages/Episodes'
import { Events } from './pages/Events'
import { FormPage } from './pages/FormPage'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'

export type PlayerControls = { playingSlug?: string; toggle: (episode: Episode) => void }

export const usePlayer = () => useOutletContext<PlayerControls>()

/** Around every page, and never rebuilt between them: that is what keeps the sound going. */
function Layout() {
  const audio = useRef<HTMLAudioElement>(null)
  const main = useRef<HTMLElement>(null)
  const [current, setCurrent] = useState<Episode | null>(null)
  const [playing, setPlaying] = useState(false)
  const { pathname } = useLocation()
  const shown = useRef(pathname)

  // Tell keyboard and screen reader users that the page changed
  useEffect(() => {
    if (shown.current !== pathname) main.current?.focus({ preventScroll: true })
    shown.current = pathname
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
      <Header />
      <main ref={main} id="main" tabIndex={-1} className="outline-none">
        <Outlet context={{ playingSlug: playing ? current?.slug : undefined, toggle } satisfies PlayerControls} />
      </main>
      <OutlineFooter />
      <Player audio={audio} episode={current} playing={playing} onPlaying={setPlaying} onToggle={toggle} onClose={close} />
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
        { path: '/events', element: <Events /> },
        { path: '/about', element: <About /> },
        { path: '/testimony', element: <FormPage key="testimony" kind="testimony" /> },
        { path: '/prayer', element: <FormPage key="prayer" kind="prayer" /> },
        { path: '/journey', element: <FormPage key="journey" kind="journey" /> },
        { path: '*', element: <NotFound /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL },
)

export default function App() {
  return <RouterProvider router={router} />
}
