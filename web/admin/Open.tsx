import { Copy, DoorOpen } from 'lucide-react'
import { asset } from '../src/lib'
import { rowsOf, save } from './api'
import { ask, say } from './ask'
import { copy } from './Podcast'
import { useOverview } from './Shell'

/** Before the website opens, people only see the waitlist */
export function OpenSite() {
  const { overview: o, refresh } = useOverview()
  if (!o) return null
  const link = new URL(asset('waitlist/'), location.href).href

  async function change(open: boolean) {
    const people = o!.subscribers === 1 ? '1 person' : `${o!.subscribers} people`
    const sure = await ask(open
      ? { title: 'Open the website now?', text: o!.launched ? 'Everyone can see all of it. The waitlist got its email the first time, so nobody gets another one.' : `Everyone can see all of it, and ${people} on the waitlist get an email that says so. That email cannot be taken back.`, yes: 'Open it', no: 'Not yet' }
      : { title: 'Close the website?', text: 'Visitors will only see the waitlist, until you open it again.', yes: 'Close it', no: 'Leave it open' })
    if (!sure) return
    try {
      const row = (await rowsOf('words')).find((w) => w.name === 'site.open')!
      await save('words', row.id, { value: open ? 'on' : 'off' })
      say(open ? 'Your website is open!' : 'Only the waitlist shows now')
    } catch (problem) {
      say((problem as Error).message)
    }
    refresh()
  }

  if (o.open) {
    return (
      <section className="mt-6 flex flex-wrap items-center gap-3 rounded-3xl bg-tint p-5">
        <p className="flex-1 text-lg font-bold">Your website is open</p>
        <button type="button" onClick={() => change(false)} className="pill border border-slate hover:bg-line/50">Close it</button>
      </section>
    )
  }
  return (
    <section className="mt-6 rounded-3xl bg-ink p-5 text-white sm:p-7">
      <h2 className="text-2xl">Your website is not open yet</h2>
      <p className="mt-1 text-lg text-white/80">Everyone else only sees the waitlist. Share this link, and people leave their email:</p>
      <p className="mt-3 font-semibold wrap-anywhere text-amber select-all">{link}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => copy(link)} className="pill bg-white text-ink"><Copy size={18} aria-hidden /> Copy the link</button>
        <button type="button" onClick={() => change(true)} className="pill border border-white/60 hover:bg-white/15"><DoorOpen size={20} aria-hidden /> Open the website</button>
      </div>
    </section>
  )
}
