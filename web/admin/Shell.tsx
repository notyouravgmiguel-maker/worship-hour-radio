import { ArrowLeft, ChevronRight, ExternalLink, Headphones, House, LogOut, MailOpen, Menu as MenuIcon, Moon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useOutletContext } from 'react-router'
import { Logo } from '../src/components/Logo'
import { useTheme } from '../src/components/ThemeToggle'
import { asset } from '../src/lib'
import { call, useLoad, type Overview } from './api'
import { groups, sections, type Section } from './sections'
import { Alerts, Find, Install } from './Tools'

export const useOverview = () => useOutletContext<{ overview?: Overview; error: string; refresh: () => void }>()

/** The picture of an area: the same colour and shape everywhere, so it can be found without reading */
export function Badge({ of: { Icon, color }, big }: { of: Pick<Section, 'Icon' | 'color'>; big?: boolean }) {
  return (
    <span aria-hidden style={{ background: color }} className={`grid shrink-0 place-items-center text-white ${big ? 'size-14 rounded-2xl' : 'size-9 rounded-xl'}`}>
      <Icon size={big ? 28 : 20} />
    </span>
  )
}

function Extras({ className }: { className: string }) {
  const { theme, change } = useTheme()
  return (
    <>
      <a href={asset('')} target="_blank" rel="noreferrer" className={className}><ExternalLink size={22} aria-hidden className="mx-1.5" /> See the website</a>
      <button type="button" role="switch" aria-checked={theme === 'dark'} onClick={change} className={className}><Moon size={22} aria-hidden className="mx-1.5" /> Dark mode: {theme === 'dark' ? 'on' : 'off'}</button>
      <button
        type="button"
        onClick={() => call('session.php', { sign_out: true }).catch(() => {}).then(() => location.reload())}
        className={className}
      >
        <LogOut size={22} aria-hidden className="mx-1.5" /> Sign out
      </button>
    </>
  )
}

const Count = ({ n = 0 }: { n?: number }) => (n > 0 ? <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[#dc2626] px-1.5 text-sm font-bold text-white">{n}<span className="sr-only"> new</span></span> : null)
/** What waits for the team in an area */
const waiting = (path: string, o?: Overview) => (path === 'messages' ? o?.new_messages : path === 'comments' ? o?.new_comments : 0)

export function Shell() {
  const { pathname } = useLocation()
  const { data: overview, error, reload } = useLoad(() => call<Overview>('admin.php'), [pathname])
  // The bell notices new things while the page stays open
  useEffect(() => {
    const timer = setInterval(() => document.hidden || reload(), 60000)
    return () => clearInterval(timer)
  }, [reload])
  const main = useRef<HTMLElement>(null)
  const shown = useRef(pathname)
  useEffect(() => {
    if (shown.current !== pathname) main.current?.focus({ preventScroll: true })
    shown.current = pathname
  }, [pathname])

  // Phones and tablets: one step back, and the menu for what has no place in the dock
  const [, first, deeper] = pathname.split('/')
  const area = sections.find((s) => s.path === first)
  const docked = ['/', '/menu', '/episodes', '/messages'].includes(pathname)
  const up = docked ? undefined : deeper ? { to: `/${first}`, name: area?.name } : { to: '/menu', name: 'Menu' }

  const row = 'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-2xl px-2.5 text-left font-semibold transition-colors'
  const side = ({ isActive }: { isActive: boolean }) => `${row} ${isActive ? 'bg-amber text-ink' : 'hover:bg-line/50'}`
  const tab = ({ isActive }: { isActive: boolean }) => `relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-[1.375rem] text-sm font-semibold transition-colors ${isActive ? 'bg-amber text-ink' : ''}`

  return (
    <div className="md:grid md:grid-cols-[17rem_minmax(0,1fr)]">
      <ScrollRestoration />
      <aside className="sticky top-0 h-svh overflow-y-auto border-r border-line bg-tint p-4 max-md:hidden">
        <NavLink to="/" className="block rounded-2xl bg-ink p-3.5"><Logo file="logo" label="Worship Hour Radio, admin home" className="h-auto w-37" /></NavLink>
        <nav aria-label="Admin" className="mt-4">
          <NavLink to="/" end className={side}><Badge of={{ Icon: House, color: '#0c1424' }} /> Home</NavLink>
          {groups.map((group) => (
            <div key={group} className="mt-5">
              <p className="px-2.5 text-slate">{group}</p>
              {sections.filter((s) => s.group === group).map((s) => (
                <NavLink key={s.path} to={`/${s.path}`} className={side}>
                  <Badge of={s} /> <span className="flex-1">{s.name}</span> <Count n={waiting(s.path, overview)} />
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="mt-5 border-t border-line pt-4"><Extras className={`${row} hover:bg-line/50`} /></div>
      </aside>
      <main ref={main} tabIndex={-1} className="mx-auto min-h-svh w-full max-w-4xl min-w-0 px-4 pb-[calc(var(--bottom)+1.5rem)] outline-none sm:px-8 md:pt-10 md:pb-16 max-md:has-data-save:pb-0">
        <div className="flex items-center gap-2 max-md:frosted max-md:sticky max-md:top-0 max-md:z-20 max-md:-mx-4 max-md:mb-3 max-md:bg-page/85 max-md:px-4 max-md:pt-[calc(0.5rem+env(safe-area-inset-top))] max-md:pb-2 max-md:sm:-mx-8 max-md:sm:px-8 md:-mt-4 md:mb-3">
          {up && <Link to={up.to} className="-ml-2 inline-flex min-h-12 min-w-0 items-center gap-2 rounded-full px-2 text-lg font-semibold active:bg-tint md:hidden"><ArrowLeft size={24} aria-hidden className="shrink-0" /><span className="truncate">{up.name}</span></Link>}
          <div className="ml-auto flex shrink-0 gap-2">{pathname === '/' && <Install />}<Find /><Alerts overview={overview} /></div>
        </div>
        {/* A new page starts clean: nothing typed about one episode may end up in another */}
        <Outlet key={pathname} context={{ overview, error, refresh: reload }} />
      </main>
      {/* Makes room for the Save button on pages that have one */}
      <nav aria-label="Admin" className="frosted fixed inset-x-3 mx-auto max-w-xl bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 grid grid-cols-4 rounded-[1.75rem] border border-fg/10 bg-card/80 p-1.5 shadow-[0_8px_30px_rgb(0_0_0/0.22)] md:hidden [:root:has([data-save])_&]:hidden">
        <NavLink to="/" end className={tab}><House size={22} aria-hidden /> Home</NavLink>
        <NavLink to="/episodes" className={tab}><Headphones size={22} aria-hidden /> Episodes</NavLink>
        <NavLink to="/messages" className={tab}><MailOpen size={22} aria-hidden /> Messages <span className="absolute top-0.5 left-1/2 ml-2"><Count n={overview?.new_messages} /></span></NavLink>
        <NavLink to="/menu" className={({ isActive }) => tab({ isActive: isActive || up?.to === '/menu' || (!!deeper && first !== 'episodes') })}><MenuIcon size={22} aria-hidden /> Menu <span className="absolute top-0.5 left-1/2 ml-2"><Count n={overview?.new_comments} /></span></NavLink>
      </nav>
    </div>
  )
}

/** Phones and tablets: every area, in groups. Computers have it at the side */
export function Menu() {
  const { overview } = useOverview()
  useEffect(() => {
    document.title = 'Menu | Worship Hour Radio admin'
  }, [])
  const row = 'flex min-h-16 w-full cursor-pointer items-center gap-4 px-4 py-3 text-left text-lg transition-colors hover:bg-line/50 active:bg-line/50'
  const box = 'mt-3 divide-y divide-line overflow-hidden rounded-3xl bg-tint'
  return (
    <>
      <h1 className="text-3xl leading-tight sm:text-4xl">Menu</h1>
      <div className="mt-6 gap-x-6 sm:columns-2">
        {groups.map((group) => (
          <section key={group} className="mb-7 break-inside-avoid">
            <h2 className="px-1 text-xl">{group}</h2>
            <ul className={box}>
              {sections.filter((s) => s.group === group).map((s) => (
                <li key={s.path}><Link to={`/${s.path}`} className={row}><Badge of={s} /><span className="min-w-0 flex-1"><span className="block leading-tight font-bold">{s.name}</span><span className="block text-base leading-snug text-slate">{s.hint}</span></span><Count n={waiting(s.path, overview)} /><ChevronRight size={20} aria-hidden className="shrink-0 text-slate" /></Link></li>
              ))}
            </ul>
          </section>
        ))}
        <section className="break-inside-avoid"><h2 className="px-1 text-xl">You</h2><div className={box}><Extras className={`${row} font-semibold`} /></div></section>
      </div>
    </>
  )
}

/** The top of every page but the home page */
export function Top({ of, children }: { of: Section; children?: React.ReactNode }) {
  useEffect(() => {
    document.title = `${of.name} | Worship Hour Radio admin`
  }, [of])
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-5">
      <Badge of={of} big />
      <div className="min-w-0 flex-1">
        <h1 className="text-3xl leading-tight sm:text-4xl">{of.name}</h1>
        <p className="leading-snug text-slate sm:text-lg">{of.hint}</p>
      </div>
      {children}
    </div>
  )
}

/** While loading, or when it failed */
export function Waiting({ error, retry }: { error: string; retry: () => void }) {
  if (!error) return <p role="status" className="mt-10 text-lg text-slate">Loading…</p>
  return (
    <div role="alert" className="mt-8 rounded-3xl border-2 border-fg p-6">
      <p className="text-lg font-semibold">{error}</p>
      <button type="button" onClick={retry} className="pill mt-4 bg-amber text-ink">Try again</button>
    </div>
  )
}
