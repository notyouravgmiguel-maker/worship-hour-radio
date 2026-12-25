import { Bell, CalendarCheck, CalendarX, Download, MailOpen, MessageCircle, Search, TriangleAlert, UserPlus, X } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { apple, installed, installPrompt, onInstallChange } from '../src/install'
import { load, save } from '../src/lib'
import { canNotify, notified, notify } from '../src/push'
import { niceDate, rowsOf, type Overview } from './api'
import { Switch } from './fields'
import { Badge } from './Shell'
import { section, sections, type Section } from './sections'

const round = 'relative grid size-12 cursor-pointer place-items-center rounded-full bg-tint transition hover:bg-line/50 active:scale-[0.96]'

/** Opens over the page, and closes when another page opens */
function Sheet({ title, open, close, children }: { title: string; open: boolean; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { pathname } = useLocation()
  useEffect(() => {
    if (open) {
      dialog.current?.showModal()
      dialog.current?.querySelector('input')?.focus() // it would start at the close button
    } else dialog.current?.close()
  }, [open])
  useEffect(close, [pathname])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={close}
      onClick={(e) => e.target === dialog.current && close()}
      className="mx-auto mt-[calc(1rem+env(safe-area-inset-top))] mb-auto max-h-[calc(100dvh-2rem)] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-3xl bg-card text-fg shadow-2xl transition duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] backdrop:bg-black/50 starting:-translate-y-2 starting:opacity-0"
    >
      <div className="p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <h2 className="flex-1 text-2xl">{title}</h2>
          <button type="button" onClick={close} aria-label="Close" className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-tint"><X aria-hidden /></button>
        </div>
        {open && children}
      </div>
    </dialog>
  )
}

/** Puts the admin on the home screen or the desktop, as an app of its own. Gone once it is there */
export function Install() {
  const prompt = useSyncExternalStore(onInstallChange, installPrompt)
  const [open, setOpen] = useState(false)
  if (installed() || (!prompt && !apple)) return null
  return (
    <>
      <button type="button" onClick={() => (prompt ? prompt.prompt() : setOpen(true))} className="flex h-12 cursor-pointer items-center gap-2 rounded-full bg-tint px-4 font-semibold transition hover:bg-line/50 active:scale-[0.96]"><Download size={22} aria-hidden /> Install app</button>
      <Sheet title="Put it on your home screen" open={open} close={() => setOpen(false)}>
        <ol className="mt-2 list-decimal space-y-2 pl-6 text-lg">
          <li>Open this page in Safari.</li>
          <li>Tap the Share button, the square with an arrow pointing up.</li>
          <li>Tap “Add to Home Screen”, then “Add”.</li>
        </ol>
        <p className="mt-3 text-slate">Sign in once more when you open it from there.</p>
      </Sheet>
    </>
  )
}

const forms: Record<string, string> = { testimony: 'sent a testimony', prayer: 'asked for prayer', journey: 'wants to be on The Journey' }
function news({ kind, what, who, about }: Overview['recent'][number]) {
  const name = who || 'Someone'
  if (kind === 'message') return { Icon: MailOpen, text: `${name} ${forms[what]}`, to: '/messages' }
  if (kind === 'comment') return { Icon: MessageCircle, text: `${name} wrote about ${what}`, to: '/comments' }
  if (kind === 'joined') return { Icon: UserPlus, text: `${name} joined your email list`, to: '/waitlist' }
  return kind === 'coming' ? { Icon: CalendarCheck, text: `${name} is coming to ${what}`, to: `/events/${about}/guests` } : { Icon: CalendarX, text: `${name} cannot come to ${what}`, to: `/events/${about}/guests` }
}

export function Alerts({ overview: o }: { overview?: Overview }) {
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(() => load('admin-seen', ''))
  const [trouble, setTrouble] = useState('')
  const [phone, setPhone] = useState(() => notified('team'))
  const fresh = o?.recent.filter((r) => r.at > seen).length ?? 0
  const wrong = o ? [
    o.email_ready && !o.timer_ready && 'Emails do not send by themselves yet.',
    o.emails_lost + (o.email_error ? o.emails_waiting : 0) > 0 && 'Some emails are not going out.',
  ].filter((w) => w !== false) : []
  const count = fresh + wrong.length
  function close() {
    if (open && o?.recent[0]) {
      setSeen(o.recent[0].at)
      save('admin-seen', o.recent[0].at)
    }
    setOpen(false)
  }
  async function changePhone(on: boolean) {
    setTrouble('')
    try {
      await notify('team', on)
      setPhone(on)
    } catch (problem) {
      setTrouble((problem as Error).message)
    }
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={count ? `What is new: ${count}` : 'What is new'} className={round}>
        <Bell size={22} aria-hidden />
        {count > 0 && <span aria-hidden className="absolute -top-0.5 -right-0.5 grid h-6 min-w-6 place-items-center rounded-full bg-[#dc2626] px-1.5 text-sm font-bold text-white">{count > 19 ? '20+' : count}</span>}
      </button>
      <Sheet title="What is new" open={open} close={close}>
        {canNotify() && <div className="mt-3"><Switch label="Notify me on this device" hint="When someone writes to you, or answers about an event." on={phone} change={changePhone} /></div>}
        <p role="alert" className="mt-2 font-semibold empty:hidden">{trouble}</p>
        <ul className="mt-2 divide-y divide-line">
          {wrong.map((text) => <li key={text}><Link to="/email" className="flex min-h-14 items-center gap-3 py-3 text-lg font-semibold"><TriangleAlert size={22} aria-hidden className="shrink-0 text-[#b45309]" /> {text}</Link></li>)}
          {o?.recent.map((r) => {
            const { Icon, text, to } = news(r)
            return (
              <li key={`${r.kind} ${r.at} ${r.about} ${r.who}`}>
                <Link to={to} onClick={close} className="flex min-h-14 items-center gap-3 py-3">
                  <Icon size={22} aria-hidden className="shrink-0 text-slate" />
                  <span className="min-w-0 flex-1"><span className={`line-clamp-2 text-lg leading-snug wrap-anywhere ${r.at > seen ? 'font-bold' : ''}`}>{text}</span><span className="text-slate">{niceDate(r.at)}</span></span>
                  {r.at > seen && <span className="size-3 shrink-0 rounded-full bg-[#dc2626]"><span className="sr-only">New</span></span>}
                </Link>
              </li>
            )
          })}
        </ul>
        {o && o.recent.length + wrong.length === 0 && <p className="mt-3 rounded-2xl bg-tint p-6 text-center text-lg text-slate">Nothing yet. You will see it here when someone writes, joins your email list or signs up for an event.</p>}
      </Sheet>
    </>
  )
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
type Hit = { of: Section; title: string; more: string; to: string }

/** Everything there is to find. shortcut: it gets every list when it opens, search in the API when they reach thousands of rows. */
async function everything(): Promise<Hit[]> {
  const lists = await Promise.allSettled([
    ...sections.filter((s) => s.list && s.list !== 'site').map(async (of) => (await rowsOf(of.list!)).map((r) => ({ of, title: of.title!(r), more: String(r.notes ?? r.text ?? r.reading ?? r.minister ?? ''), to: of.fields ? `/${of.path}/${r.id}` : `/${of.path}` }))),
    rowsOf('messages').then((rows) => rows.map((r) => ({ of: section('messages'), title: r.name || 'A message', more: r.message, to: '/messages' }))),
    rowsOf('guests').then((rows) => rows.map((r) => ({ of: section('events'), title: r.name, more: `${r.coming ? 'Coming' : 'Not coming'} • ${r.email} ${r.phone}`, to: `/events/${r.event_id}/guests` }))),
    rowsOf('words').then((rows) => rows.map((r) => (['switch', 'order'].includes(r.kind) ? { of: section('switches'), title: r.label, more: '', to: '/switches' } : { of: section('words'), title: r.label, more: r.kind === 'text' ? r.value : r.page, to: `/words/${encodeURIComponent(r.page)}` }))),
  ])
  return [...sections.map((of) => ({ of, title: of.name, more: of.hint, to: `/${of.path}` })), ...lists.flatMap((l) => (l.status === 'fulfilled' ? l.value : []))]
}

export function Find() {
  const [open, setOpen] = useState(false)
  const [all, setAll] = useState<Hit[]>()
  const [text, setText] = useState('')
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
        e.preventDefault()
        setOpen(true)
      }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])
  useEffect(() => {
    if (!open) return
    setText('')
    everything().then(setAll)
  }, [open])
  const words = plain(text).split(/\s+/).filter(Boolean)
  // What has the words in its name comes first
  const hits = words.length === 0 ? [] : (all ?? []).filter((h) => words.every((w) => plain(`${h.title} ${h.more}`).includes(w))).sort((a, b) => Number(plain(b.title).includes(words[0])) - Number(plain(a.title).includes(words[0])))
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Search everything" className={round}><Search size={22} aria-hidden /></button>
      <Sheet title="Search" open={open} close={() => setOpen(false)}>
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search everything" placeholder="A name, a word, an email…" className="field" />
        <p role="status" className="mt-3 text-slate">{words.length === 0 ? 'Episodes, events, people, messages, and every word on the site.' : !all ? 'Looking…' : hits.length === 0 ? 'Nothing found. Try another word.' : hits.length === 1 ? '1 found' : `${hits.length} found`}</p>
        <ul className="mt-1 divide-y divide-line">
          {hits.slice(0, 30).map((h, i) => (
            <li key={i}><Link to={h.to} onClick={() => setOpen(false)} className="flex min-h-14 items-center gap-3 py-2"><Badge of={h.of} /><span className="min-w-0 flex-1"><span className="block truncate text-lg font-semibold">{h.title}</span><span className="block truncate text-slate">{h.of.name}{h.more && ` • ${h.more}`}</span></span></Link></li>
          ))}
        </ul>
      </Sheet>
    </>
  )
}
