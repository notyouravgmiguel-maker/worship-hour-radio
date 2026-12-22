import { X } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { createBrowserRouter, Outlet, ScrollRestoration, useLocation, useNavigationType, useOutletContext, useSearchParams } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { OutlineFooter } from '@/components/ui/outline-footer'
import { Dock, tabOf } from './components/Dock'
import { Header } from './components/Header'
import { Player, savePosition } from './components/Player'
import { isOpen, linked, paint, words, type Episode } from './content'
import { asset, load, save } from './lib'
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

// The admin leaves this mark in the browser, so the team can look around before the website opens.
// It is a curtain, not a lock: who knows the trick can look too.
const preview = !isOpen() && load('preview', false)
const closed = !isOpen() && !preview

paint()

/** All there is before the website opens: the waitlist, and the links in emails about an event */
function Soon() {
  const [params] = useSearchParams()
  return params.has('event') || params.has('me') ? <Events /> : <Waitlist closed />
}

/** Around every page, and never rebuilt between them: that is what keeps the sound going. */
function Layout() {
  const audio = useRef<HTMLAudioElement>(null)
  const main = useRef<HTMLElement>(null)
  const [current, setCurrent] = useState<Episode | null>(null)
  const [playing, setPlaying] = useState(false)
  const { pathname } = useLocation()
  const back = useNavigationType() === 'POP'
  const shown = useRef(pathname)
  const [banner, setBanner] = useState(words('feature.banner') === 'on' && load('banner-closed', '') !== words('banner.text'))
  const poster = closed || pathname.startsWith('/waitlist') // stands on its own, but the sound keeps playing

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
      {preview && !poster && <p className="pointer-events-none fixed inset-x-0 top-[calc(4.5rem+env(safe-area-inset-top))] z-30 mx-auto w-fit rounded-full bg-amber px-4 py-1.5 text-sm font-semibold text-ink shadow-lg md:top-24">Not open yet. Only you see this.</p>}
      {!poster && (
        <Header current={current} playingSlug={playing ? current?.slug : undefined} toggle={toggle}>
          {banner && (
            <div className="flex h-12 items-center gap-2 bg-amber pl-5 text-ink sm:pl-12">
              <p className="line-clamp-2 flex-1 text-sm leading-tight font-semibold sm:text-base">
                {words('banner.text')} {words('banner.link') && <a href={asset(words('banner.link'))} className="whitespace-nowrap underline underline-offset-2">See more</a>}
              </p>
              <button type="button" onClick={() => { save('banner-closed', words('banner.text')); setBanner(false) }} aria-label="Close this message" className="grid size-12 shrink-0 cursor-pointer place-items-center"><X size={20} aria-hidden /></button>
            </div>
          )}
        </Header>
      )}
      <main ref={main} id="main" tabIndex={-1} className={`overflow-x-clip outline-none ${poster ? '' : `max-md:min-h-svh max-md:pb-(--bottom) ${banner && pathname !== '/' ? 'pt-12' : ''}`}`}>
        <Outlet context={{ playingSlug: playing ? current?.slug : undefined, toggle } satisfies PlayerControls} />
      </main>
      {!poster && <OutlineFooter />}
      {/* Floats over the page on a phone, where main leaves room for it. Its gaps let taps through. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 *:pointer-events-auto max-md:pb-[env(safe-area-inset-bottom)] md:sticky">
        <Player audio={audio} episode={current} playing={playing} onPlaying={setPlaying} onToggle={toggle} onClose={close} />
        {!poster && <Dock />}
      </div>
    </>
  )
}

const router = createBrowserRouter(
  [
    {
      element: <Layout />,
      children: closed ? [{ path: '*', element: <Soon /> }] : [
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
        { path: '/waitlist', element: <Waitlist /> }, // also when it is off: the links in our emails lead here
        { path: '*', element: <NotFound /> },
      ].filter((route) => route !== false),
    },
  ],
  { basename: import.meta.env.BASE_URL },
)

export default function App() {
  return <RouterProvider router={router} />
}
