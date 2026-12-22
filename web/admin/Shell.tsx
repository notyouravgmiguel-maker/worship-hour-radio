import { ExternalLink, Headphones, House, LogOut, MailOpen, Moon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { NavLink, Outlet, ScrollRestoration, useLocation, useOutletContext } from 'react-router'
import { Logo } from '../src/components/Logo'
import { useTheme } from '../src/components/ThemeToggle'
import { asset } from '../src/lib'
import { call, useLoad, type Overview } from './api'
import { sections, type Section } from './sections'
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
      <button type="button" role="switch" aria-checked={theme === 'dark'} onClick={change} className={className}><Moon size={22} aria-hidden className="mx-1.5" /> {theme === 'dark' ? 'Dark mode is on' : 'Dark mode is off'}</button>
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

  const news = overview?.new_messages ?? 0
  const count = news > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[#dc2626] px-1.5 text-sm font-bold text-white">{news}<span className="sr-only"> new</span></span>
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
          {(['Every day', 'On the site', 'The station'] as const).map((group) => (
            <div key={group} className="mt-5">
              <p className="px-2.5 text-slate">{group}</p>
              {sections.filter((s) => s.group === group).map((s) => (
                <NavLink key={s.path} to={`/${s.path}`} className={side}>
                  <Badge of={s} /> <span className="flex-1">{s.name}</span> {s.path === 'messages' && count}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="mt-5 border-t border-line pt-4"><Extras className={`${row} hover:bg-line/50`} /></div>
      </aside>
      <main ref={main} tabIndex={-1} className="mx-auto min-h-svh w-full max-w-4xl min-w-0 px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(var(--bottom)+1.5rem)] outline-none sm:px-8 md:pt-10 md:pb-16">
        <div className="mb-3 flex justify-end gap-2 md:-mt-4">{pathname === '/' && <Install />}<Find /><Alerts overview={overview} /></div>
        <Outlet context={{ overview, error, refresh: reload }} />
        {pathname === '/' && <div className="mt-8 divide-y divide-line overflow-hidden rounded-3xl bg-tint md:hidden"><Extras className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 text-left text-lg font-semibold" /></div>}
      </main>
      <nav aria-label="Admin" className="frosted fixed inset-x-3 mx-auto max-w-xl bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 grid grid-cols-3 rounded-[1.75rem] border border-fg/10 bg-card/80 p-1.5 shadow-[0_8px_30px_rgb(0_0_0/0.22)] md:hidden">
        <NavLink to="/" end className={tab}><House size={22} aria-hidden /> Home</NavLink>
        <NavLink to="/episodes" className={tab}><Headphones size={22} aria-hidden /> Episodes</NavLink>
        <NavLink to="/messages" className={tab}><MailOpen size={22} aria-hidden /> Messages {news > 0 && <span className="absolute top-0.5 left-1/2 ml-2">{count}</span>}</NavLink>
      </nav>
    </div>
  )
}

/** The top of every page but the home page */
export function Top({ of, children }: { of: Section; children?: React.ReactNode }) {
  useEffect(() => {
    document.title = `${of.name} | Worship Hour Radio admin`
  }, [of])
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Badge of={of} big />
      <div className="min-w-0 flex-1">
        <h1 className="text-3xl leading-tight sm:text-4xl">{of.name}</h1>
        <p className="text-lg text-slate">{of.hint}</p>
      </div>
      {children}
    </div>
  )
}

/** While loading, or when it failed */
export function Waiting({ error, retry }: { error: string; retry: () => void }) {
  if (!error) return <p role="status" className="mt-10 text-lg text-slate">Getting it…</p>
  return (
    <div role="alert" className="mt-8 rounded-3xl border-2 border-fg p-6">
      <p className="text-lg font-semibold">{error}</p>
      <button type="button" onClick={retry} className="pill mt-4 bg-amber text-ink">Try again</button>
    </div>
  )
}
