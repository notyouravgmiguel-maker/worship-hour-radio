import { useEffect } from 'react'
import { EventList } from '../components/EventList'
import { events } from '../content'
import { upcoming } from '../lib'

export function Events() {
  const next = upcoming(events)

  useEffect(() => {
    document.title = 'Events | Worship Hour Radio'
  }, [])

  return (
    <div className="wrap min-h-svh pt-32 pb-20 sm:pt-40">
      <h1 className="text-4xl leading-[1.05] sm:text-5xl">Events</h1>
      <p className="mt-3 mb-10 max-w-xl text-lg text-pretty text-slate">Days in the Christian year to pray, read and give thanks together.</p>
      <h2 className="sr-only">Coming up</h2>
      {next.length > 0 ? <EventList events={next} /> : <p className="text-lg">Nothing is planned yet. Come back soon.</p>}
    </div>
  )
}
