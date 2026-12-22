import { BookOpen, Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { usePlayer } from '../App'
import { PlayButton } from '../components/PlayButton'
import { episodes, words } from '../content'
import { asset, bibleLink, load, save } from '../lib'

type Day = { day: number; reading: string; episode: string | null }

const MONTH = 30

export function BiblePlan() {
  const { playingSlug, toggle } = usePlayer()
  const [days, setDays] = useState<Day[] | 'loading' | 'failed'>('loading')
  // Kept in this browser only: there are no accounts
  const [read, setRead] = useState<number[]>(() => load('bible-days', []))

  useEffect(() => {
    document.title = 'Bible plan | Worship Hour Radio'
    fetch(asset('api/plan.php'))
      .then((answer) => (answer.ok ? answer.json() : Promise.reject(answer.status)))
      .then((plan) => setDays(plan.days))
      .catch(() => setDays('failed'))
  }, [])

  function mark(day: number, done: boolean) {
    const next = done ? [...read, day] : read.filter((d) => d !== day)
    setRead(next)
    save('bible-days', next)
  }

  const list = Array.isArray(days) ? days : []
  const next = list.find((d) => !read.includes(d.day))
  const recording = next && episodes.find((e) => e.slug === next.episode)
  const months = Array.from({ length: Math.ceil(list.length / MONTH) }, (_, i) => list.slice(i * MONTH, (i + 1) * MONTH))

  return (
    <div className="wrap min-h-svh pt-20 pb-6 sm:pt-40 sm:pb-20">
      <h1 className="max-w-3xl text-3xl leading-[1.05] sm:text-6xl">{words('bible.title')}</h1>
      <p className="mt-4 max-w-xl text-lg text-pretty text-slate">{words('bible.text')}</p>
      {days === 'loading' && <p role="status" className="mt-10 text-lg">Loading the plan…</p>}
      {days === 'failed' && <p role="status" className="mt-10 text-lg">The plan did not load. Check your connection and open this page again.</p>}
      {list.length > 0 && (
        <>
          <section aria-labelledby="next" className="mt-6 rounded-3xl bg-amber sm:mt-10 p-6 text-ink sm:p-10">
            {next ? (
              <>
                <p className="text-lg">Your next reading: day {next.day}</p>
                <h2 id="next" className="mt-1 text-4xl leading-tight sm:text-5xl">{next.reading}</h2>
                <div className="mt-6 flex flex-wrap gap-3">
                  {recording && <PlayButton episode={recording} playing={playingSlug === recording.slug} onToggle={toggle} label="Listen" className="pill bg-ink text-white outline-ink hover:bg-ink/85" />}
                  <a href={bibleLink(next.reading)} target="_blank" rel="noreferrer" className={`pill outline-ink ${recording ? 'border border-ink hover:bg-ink/10' : 'bg-ink text-white hover:bg-ink/85'}`}>
                    <BookOpen size={18} aria-hidden /> Read it on Bible Gateway
                  </a>
                  <button type="button" onClick={() => mark(next.day, true)} className="pill border border-ink outline-ink hover:bg-ink/10">
                    <Check size={18} aria-hidden /> I have read it
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 id="next" className="text-4xl leading-tight sm:text-5xl">You have read the whole Bible</h2>
                <button type="button" onClick={() => { setRead([]); save('bible-days', []) }} className="pill mt-6 bg-ink text-white outline-ink hover:bg-ink/85">Start again</button>
              </>
            )}
          </section>
          <p role="status" className="mt-8 text-slate">{read.length} of {list.length} days read</p>
          <div className="mt-4 border-b border-line">
            {months.map((month) => {
              const done = month.filter((d) => read.includes(d.day)).length
              return (
                <details key={month[0].day} className="border-t border-line">
                  <summary className="min-h-14 cursor-pointer py-4 font-display text-xl font-bold">
                    Days {month[0].day} to {month.at(-1)!.day}
                    {done > 0 && <span className="ml-3 font-sans text-base font-normal text-slate">{done} read</span>}
                  </summary>
                  <ul className="grid gap-x-10 pb-6 sm:grid-cols-2 lg:grid-cols-3">
                    {month.map((d) => (
                      <li key={d.day}>
                        <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
                          <input type="checkbox" checked={read.includes(d.day)} onChange={(e) => mark(d.day, e.target.checked)} className="size-5 shrink-0 accent-fg" />
                          <span><span className="text-slate">Day {d.day}:</span> {d.reading}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </details>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
