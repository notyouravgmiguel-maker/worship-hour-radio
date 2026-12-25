import { Bell, ChevronRight, CirclePlay, Download, HandHeart, Info, Mail, Mic, Moon, PenLine } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { BrandLogo, brandName } from '../components/BrandLogo'
import { BuiltBy } from '../components/BuiltBy'
import { Logo } from '../components/Logo'
import { NotifyButton } from '../components/NotifyButton'
import { useTheme } from '../components/ThemeToggle'
import { contact, joinWords, linked, platforms, words } from '../content'
import { listenOn } from '../lib'
import { apple, installed, installPrompt, onInstallChange } from '../install'

const row = 'flex min-h-15 w-full cursor-pointer items-center gap-4 px-4 py-2 text-left text-lg font-semibold transition-colors hover:bg-line/40 active:bg-line/60'

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="px-4 font-sans text-base font-normal tracking-normal text-slate">{title}</h2>
      <ul className="mt-2 divide-y divide-line overflow-hidden rounded-2xl bg-tint">{children}</ul>
    </section>
  )
}

function Row({ to, icon, label }: { to: string; icon: ReactNode; label: string }) {
  const inside = (
    <>
      <span aria-hidden className="grid size-9 shrink-0 place-items-center">{icon}</span>
      <span className="min-w-0 flex-1 wrap-anywhere">{label}</span>
      <ChevronRight size={20} aria-hidden className="shrink-0 text-slate" />
    </>
  )
  return <li>{to.startsWith('/') ? <Link to={to} className={row}>{inside}</Link> : <a href={to} target="_blank" rel="noreferrer" className={row}>{inside}</a>}</li>
}

/** What the menu and the footer hold on larger screens */
export function More() {
  const [prompt, setPrompt] = useState(installPrompt)
  const { theme, change } = useTheme()
  const listen = listenOn(platforms)

  useEffect(() => {
    document.title = 'More | Worship Hour Radio'
    return onInstallChange(() => setPrompt(installPrompt()))
  }, [])

  return (
    <div className="wrap max-w-2xl pt-20 pb-6 sm:pt-36 sm:pb-12">
      <h1 className="px-4 text-3xl sm:text-4xl">More</h1>
      {!installed() && prompt && (
        <button type="button" onClick={() => prompt.prompt()} className="mt-6 flex w-full cursor-pointer items-center gap-4 rounded-2xl bg-amber p-4 text-left text-ink transition active:scale-[0.98]">
          <Download size={26} aria-hidden className="mx-1.5 shrink-0" />
          <span><span className="block text-lg font-bold">Install the app</span>Open Worship Hour from your home screen</span>
        </button>
      )}
      {!installed() && !prompt && apple && (
        <p className="mt-6 rounded-2xl bg-amber p-4 text-ink"><strong className="block text-lg">Put it on your home screen</strong>In Safari, tap the Share button, then “Add to Home Screen”.</p>
      )}
      <NotifyButton className="mt-6 flex min-h-15 w-full cursor-pointer items-center gap-4 rounded-2xl bg-tint px-5.5 py-2 text-left text-lg font-semibold transition-colors hover:bg-line/40" />
      {['/testimony/', '/prayer/', '/journey/', '/waitlist/'].some(linked) && (
      <Group title="Take part">
        {linked('/testimony/') && <Row to="/testimony/" icon={<PenLine size={24} />} label={words('testimony.title')} />}
        {linked('/prayer/') && <Row to="/prayer/" icon={<HandHeart size={24} />} label={words('prayer.title')} />}
        {linked('/journey/') && <Row to="/journey/" icon={<Mic size={24} />} label={words('journey.title')} />}
        {linked('/waitlist/') && <Row to="/waitlist/" icon={<Bell size={24} />} label={joinWords('title')} />}
      </Group>
      )}
      {listen.live && (
        <Group title="Listen on">
          {listen.list.map(({ brand, url }) => <Row key={brand} to={url} icon={<BrandLogo brand={brand} className="size-7" />} label={brandName(brand)} />)}
        </Group>
      )}
      <Group title="Worship Hour">
        {linked('/#programmes') && <Row to="/#programmes" icon={<CirclePlay size={24} />} label="Programmes" />}
        <Row to="/about/" icon={<Info size={24} />} label="About us" />
        {contact.whatsapp && <Row to={`https://wa.me/${contact.whatsapp}`} icon={<BrandLogo brand="whatsapp" className="size-7" />} label="Chat on WhatsApp" />}
        {contact.whatsappChannel && <Row to={contact.whatsappChannel} icon={<BrandLogo brand="whatsapp" className="size-7" />} label="Follow us on WhatsApp" />}
        {(['instagram', 'facebook', 'tiktok'] as const).map((brand) => contact[brand] && <Row key={brand} to={contact[brand]} icon={<BrandLogo brand={brand} className="size-7" />} label={brandName(brand)} />)}
        {contact.email && <Row to={`mailto:${contact.email}`} icon={<Mail size={24} />} label={contact.email} />}
        <li>
          <button type="button" role="switch" aria-checked={theme === 'dark'} onClick={change} className={row}>
            <span aria-hidden className="grid size-9 shrink-0 place-items-center"><Moon size={24} /></span>
            <span className="flex-1">Dark mode</span>
            <span aria-hidden className={`flex h-8 w-13 rounded-full p-1 transition-colors ${theme === 'dark' ? 'bg-amber' : 'bg-slate'}`}>
              <span className={`size-6 rounded-full transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${theme === 'dark' ? 'translate-x-5 bg-ink' : 'bg-white'}`} />
            </span>
          </button>
        </li>
      </Group>
      <div className="mt-10 px-4 text-slate">
        <Logo file="logo" label="Worship Hour Radio" className="h-auto w-37 rounded-lg bg-ink p-2.5" />
        <p className="mt-3">© {new Date().getFullYear()} Worship Hour Radio, Ondo State, Nigeria</p>
        <BuiltBy className="mt-3 text-fg" />
      </div>
    </div>
  )
}
