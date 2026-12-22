import type { Event } from '../content'

const part = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' })
  return (date: string) => format.format(new Date(date))
}
const dayNumber = part({ day: 'numeric' })
const month = part({ month: 'short', year: 'numeric' })
const weekday = part({ weekday: 'long' })

export function EventList({ events }: { events: Event[] }) {
  return (
    <ul className="border-b border-line">
      {events.map((e) => (
        <li key={e.date + e.name} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-5 border-t border-line py-4 sm:py-6 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-x-8">
          <time dateTime={e.date}>
            <span className="block font-display text-4xl leading-none font-extrabold tracking-tight sm:text-6xl">{dayNumber(e.date)}</span>
            <span className="mt-1 block text-slate sm:mt-2">{month(e.date)}</span>
          </time>
          <div>
            <h3 className="text-xl sm:text-2xl">{e.name}</h3>
            <p className="mt-1 text-pretty sm:text-lg">{e.text}</p>
            <p className="mt-1 text-slate">{[weekday(e.date), e.place, e.verse && `Read ${e.verse}`].filter(Boolean).join(' • ')}</p>
            {e.link && <a href={e.link} className="mt-1 inline-block py-2 font-semibold underline underline-offset-4">More about this event</a>}
          </div>
        </li>
      ))}
    </ul>
  )
}
