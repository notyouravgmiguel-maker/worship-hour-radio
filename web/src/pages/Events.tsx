import { useEffect } from 'react'
import { EventList } from '../components/EventList'
import { events, words } from '../content'
import { upcoming } from '../lib'

export function Events() {
  const next = upcoming(events)

  useEffect(() => {
    document.title = 'Events | Worship Hour Radio'
  }, [])

  return (
    <div className="wrap min-h-svh pt-20 pb-6 sm:pt-40 sm:pb-20">
      <h1 className="text-3xl leading-[1.05] sm:text-5xl">{words('events.title')}</h1>
      <p className="mt-2 mb-6 max-w-xl text-lg sm:mb-10 text-pretty text-slate">{words('events.text')}</p>
      <h2 className="sr-only">Coming up</h2>
      {next.length > 0 ? <EventList events={next} /> : <p className="text-lg">Nothing is planned yet. Come back soon.</p>}
    </div>
  )
}
