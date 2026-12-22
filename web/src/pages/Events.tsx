import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EventList } from '../components/EventList'
import { MyAnswer, SignUp } from '../components/SignUp'
import { events, words } from '../content'
import { upcoming } from '../lib'

/** All of them, or signing up for one: ?event=3. The email about it leads to ?me=... */
export function Events() {
  const [params] = useSearchParams()
  const id = params.get('event')
  const me = params.get('me')
  const next = upcoming(events)
  const event = id && next.find((e) => e.signup && String(e.id) === id)

  useEffect(() => {
    if (!event && !me) document.title = 'Events | Worship Hour Radio'
  }, [event, me])

  if (me) return <MyAnswer token={me} />
  if (event) return <SignUp key={event.id} event={event} />

  return (
    <div className="wrap min-h-svh pt-20 pb-6 sm:pt-40 sm:pb-20">
      <h1 className="text-3xl leading-[1.05] sm:text-5xl">{words('events.title')}</h1>
      <p className="mt-2 mb-6 max-w-xl text-lg sm:mb-10 text-pretty text-slate">{words('events.text')}</p>
      {id && <p role="alert" className="mb-6 rounded-xl border-2 border-fg p-4 font-semibold">You cannot sign up for that event any more. Here is what is coming. <Link to="/waitlist/" className="underline underline-offset-4">Hear about the next one</Link></p>}
      <h2 className="sr-only">Coming up</h2>
      {next.length > 0 ? <EventList events={next} /> : <p className="text-lg">Nothing is planned yet. Come back soon.</p>}
    </div>
  )
}
