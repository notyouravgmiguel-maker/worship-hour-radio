import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { KineticMenu } from '@/components/ui/kinetic-menu'
import { Logo } from './Logo'
import { ThemeToggle } from './ThemeToggle'

const nav = [
  ['Episodes', '/episodes/'],
  ['Programmes', '/#programmes'],
  ['Events', '/events/'],
  ['About', '/about/'],
  ['Contact', '/#contact'],
]

export function Header() {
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
    <header className={`fixed inset-x-0 top-0 z-20 transition-colors duration-150 ${overHero ? '' : 'bg-ink'}`}>
      <div className="flex h-18 items-center justify-between gap-4 pr-2 pl-5 sm:px-5 sm:pl-12">
        <Link to="/" className="min-w-0">
          <Logo file="logo" label="Worship Hour Radio, home" className="h-auto w-37 sm:w-40" />
        </Link>
        <div className="flex shrink-0 items-center sm:gap-2">
          <Link to="/episodes/" className="pill hidden bg-white text-ink hover:bg-amber sm:inline-flex">Listen now</Link>
          <ThemeToggle />
          <KineticMenu
            items={nav}
            footer={<Logo file="logo-full" label="Worship Hour Radio, radio to speak life to the world" className="h-20 w-auto" />}
          />
        </div>
      </div>
    </header>
  )
}
