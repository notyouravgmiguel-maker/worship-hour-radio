import { Pause, Play, Search } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { KineticMenu } from '@/components/ui/kinetic-menu'
import type { PlayerControls } from '../App'
import { episodes, linked, type Episode } from '../content'
import { Logo } from './Logo'
import { ThemeToggle } from './ThemeToggle'

const nav = [
  ['Episodes', '/episodes/'],
  ['Programmes', '/#programmes'],
  ['Bible plan', '/bible-plan/'],
  ['Events', '/events/'],
  ['About', '/about/'],
  ['Contact', '/#contact'],
].filter(([, to]) => linked(to))

/** current: what is in the player, if anything. children: goes above the bar */
export function Header({ current, playingSlug, toggle, children }: { current: Episode | null; children?: ReactNode } & PlayerControls) {
  const episode = current ?? episodes.at(0)
  const Icon = playingSlug ? Pause : Play
  const { pathname } = useLocation()
  const [overHero, setOverHero] = useState(false)

  // See-through while the home page's hero is behind it
  useEffect(() => {
    const check = () => setOverHero((document.getElementById('hero')?.getBoundingClientRect().bottom ?? 0) > 160)
    check()
    addEventListener('scroll', check, { passive: true })
    return () => removeEventListener('scroll', check)
  }, [pathname])

  return (
    <header className={`fixed inset-x-0 top-0 z-20 pt-[env(safe-area-inset-top)] transition-colors duration-150 ${overHero ? '' : 'bg-ink'}`}>
      {children}
      <div className="flex h-18 items-center justify-between gap-4 px-5 max-md:h-14 sm:pl-12">
        <Link to="/" className="min-w-0">
          <Logo file="logo" label="Worship Hour Radio, home" className="h-auto w-37 max-w-full sm:w-40" />
        </Link>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link to="/episodes/" state={{ search: true }} aria-label="Search episodes" className="grid size-11 place-items-center rounded-full text-white hover:bg-white/15"><Search size={22} aria-hidden /></Link>
          {episode && (
            // On a phone the hero has its own button right below
            <button
              type="button"
              onClick={() => toggle(episode)}
              aria-label={`${playingSlug ? 'Pause' : 'Listen now'}: ${episode.title}`}
              className={`pill bg-white text-ink hover:bg-amber max-sm:size-11 max-sm:min-h-0 max-sm:px-0 ${overHero ? 'max-sm:hidden' : ''}`}
            >
              <Icon size={16} fill="currentColor" aria-hidden />
              <span className="max-sm:hidden">{playingSlug ? 'Pause' : 'Listen now'}</span>
            </button>
          )}
          {/* Phones have the dock, and the theme is in More */}
          <div className="flex items-center gap-2 max-md:hidden">
            <ThemeToggle />
            <KineticMenu
              items={nav}
              footer={<Logo file="logo-full" label="Worship Hour Radio, radio to speak life to the world" className="h-20 w-auto" />}
            />
          </div>
        </div>
      </div>
    </header>
  )
}
