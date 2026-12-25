import { Copy, Mail, PenLine } from 'lucide-react'
import { Link } from 'react-router'
import { BrandLogo } from '../src/components/BrandLogo'
import { asset } from '../src/lib'
import { copy } from './Podcast'
import { OneSwitch } from './Words'

const invitation = {
  subject: 'You are invited to Worship Hour Radio',
  body: 'Hello,\n\nWorship Hour Radio is a Christian radio station from Ondo State, Nigeria: gospel music, testimonies and prayer.\n\nPress the button and leave your email. Then you are the first to know when there is something new.',
  button: 'join',
}

/** Above the people on the list: write to them, ask others to join, and choose what the site shows */
export function Invite() {
  const link = new URL(asset('waitlist/'), location.href).href
  const button = 'pill border border-slate bg-card hover:bg-line/50 max-sm:w-full'
  return (
    <>
      <Link to="/write" state={{ everyone: true }} className="pill mt-6 bg-amber text-lg text-ink max-sm:w-full"><PenLine size={22} aria-hidden /> Write a newsletter</Link>
      <section className="mt-6 rounded-3xl bg-tint p-5">
        <h2 className="text-2xl">Ask people to join</h2>
        <p className="mt-1 text-lg text-slate">Send them this link. They leave their email there.</p>
        <p className="mt-2 font-semibold wrap-anywhere select-all">{link}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => copy(link)} className={button}><Copy size={18} aria-hidden /> Copy the link</button>
          <a href={`https://wa.me/?text=${encodeURIComponent(`Join Worship Hour Radio and be the first to hear what is new: ${link}`)}`} target="_blank" rel="noreferrer" className={button}><BrandLogo brand="whatsapp" className="size-5" /> Send on WhatsApp</a>
          <Link to="/write" state={invitation} className={button}><Mail size={18} aria-hidden /> Send by email</Link>
        </div>
      </section>
      <div className="mt-6 grid gap-2">
        <OneSwitch name="feature.waitlist" label="Show the waitlist" hint="Turn it off, and people see the newsletter there instead. Everyone who joined stays on your list." />
        <OneSwitch name="feature.newsletter" label="Show the newsletter when the waitlist is off" hint="With both off, nobody new can join." />
      </div>
    </>
  )
}
