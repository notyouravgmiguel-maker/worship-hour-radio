import { ArrowLeft } from 'lucide-react'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { BrandLogo } from '../components/BrandLogo'
import { Logo } from '../components/Logo'
import { waitlist, WaitlistForm } from '../components/WaitlistForm'
import { isOpen, joinWords, linked, programmes, words } from '../content'
import { asset } from '../lib'

/** A yellow poster, without the site's menu. The needle at the bottom tunes in as the email is typed. */
function Poster({ title, tuned, children }: { title: string; tuned: number; children: ReactNode }) {
  return (
    <div style={{ '--focus': 'var(--color-ink)' } as CSSProperties} className="relative isolate flex min-h-svh flex-col overflow-hidden bg-amber text-ink">
      <img
        src={asset('photos/singer.webp')}
        alt=""
        className="absolute inset-x-0 top-0 -z-10 h-[46svh] w-full mask-b-from-40% object-cover object-top opacity-90 mix-blend-multiply grayscale md:left-auto md:h-full md:w-1/2 md:mask-b-from-70% md:mask-b-to-88% md:mask-l-from-50%"
      />
      <div className="flex items-center justify-between gap-4 px-5 pt-[calc(1rem+env(safe-area-inset-top))] sm:px-10 sm:pt-8">
        <Link to="/" className="rounded-xl bg-ink px-4 py-3 text-amber"><Logo file="logo" label="Worship Hour Radio" className="h-auto w-28 sm:w-40" /></Link>
        {isOpen() && <Link to="/" className="pill bg-ink whitespace-nowrap text-white hover:bg-white hover:text-ink max-sm:px-4"><ArrowLeft size={18} aria-hidden /> The website</Link>}
      </div>
      <div className="flex flex-1 flex-col justify-end px-5 pt-[24svh] pb-8 sm:px-10 md:justify-center md:py-12">
        <h1 className="max-w-[8ch] text-[clamp(4rem,min(13vw,24svh),13rem)] leading-[0.82] font-extrabold tracking-[-0.05em] wrap-break-word">{title}</h1>
        <div className="mt-6 max-w-xl sm:mt-10">{children}</div>
      </div>
      <div aria-hidden className="relative px-5 sm:px-10">
        <div className="relative">
          <ul className="flex justify-between gap-4 overflow-hidden text-sm font-bold whitespace-nowrap max-md:[&>:nth-child(n+4)]:hidden">
            {programmes.slice(0, 6).map((p) => <li key={p.name}>{p.name}</li>)}
          </ul>
          <div className="mt-2 h-10 bg-[repeating-linear-gradient(to_right,var(--color-ink)_0_2px,transparent_2px_14px)] mask-t-from-50% pb-[env(safe-area-inset-bottom)]" />
          <div className="absolute inset-y-0 left-0 w-full transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none" style={{ transform: `translateX(${4 + tuned * 92}%)` }}>
            <span className="absolute top-6 bottom-0 left-0 w-1.5 -translate-x-1/2 rounded-t-full bg-white shadow-[0_0_0_2px_var(--color-ink)]" />
          </div>
        </div>
      </div>
    </div>
  )
}

/** Joining, and where the links in the emails lead: ?confirm=... and ?leave=... */
export function Waitlist({ closed }: { closed?: boolean }) {
  const [params] = useSearchParams()
  const confirm = params.get('confirm')
  const leave = params.get('leave')
  const [state, setState] = useState<'open' | 'busy' | 'done'>(confirm ? 'busy' : 'open')
  const [error, setError] = useState('')
  const [tuned, setTuned] = useState(0)

  useEffect(() => {
    document.title = `${joinWords('title')} | Worship Hour Radio`
  }, [])

  function send(body: { confirm: string } | { leave: string }) {
    setState('busy')
    setError('')
    waitlist(body).then(
      () => setState('done'),
      (problem: Error) => {
        setError(problem.message)
        setState('open')
      },
    )
  }
  useEffect(() => {
    if (confirm) send({ confirm })
  }, [confirm])

  const text = 'text-lg font-medium text-pretty sm:text-2xl sm:leading-snug'
  const button = 'pill mt-6 min-h-14 bg-ink px-8 text-lg text-white hover:bg-white hover:text-ink aria-disabled:opacity-60'
  const problem = <p role="alert" className="mb-4 rounded-xl bg-ink p-4 font-semibold text-white empty:hidden">{error}</p>

  if (!closed && !confirm && !leave && !linked('/waitlist/')) return <Navigate to="/" replace />
  // Leaving takes a press: some mail programs open every link by themselves
  if (leave && state !== 'done') {
    return (
      <Poster title="Leaving?" tuned={0}>
        {problem}
        <p className={text}>We will delete your email address and stop writing to you.</p>
        <button type="button" onClick={() => state !== 'busy' && send({ leave })} aria-disabled={state === 'busy'} className={button}>
          {state === 'busy' ? 'One moment…' : 'Yes, take me off'}
        </button>
      </Poster>
    )
  }
  if ((confirm || leave) && !error) {
    return (
      <Poster title={state === 'busy' ? 'One moment' : leave ? 'You are off.' : 'You are in.'} tuned={leave ? 0 : 1}>
        <div role="status">
          {state === 'done' && <p className={text}>{leave ? closed ? 'Your email address is deleted.' : 'Your email address is deleted. You can still listen here at any time.' : closed ? 'We will write the day we open.' : 'We will write when there is something new.'}</p>}
          {state === 'done' && (closed
            ? !leave && <a href={`https://wa.me/?text=${encodeURIComponent(`Worship Hour Radio opens soon. Be the first to hear it: ${new URL(asset('waitlist/'), location.origin).href}`)}`} target="_blank" rel="noreferrer" className={button}><BrandLogo brand="whatsapp" className="size-6" /> Tell a friend</a>
            : <Link to="/episodes/" className={button}>Listen to an episode</Link>)}
        </div>
      </Poster>
    )
  }
  return (
    <Poster title={joinWords('headline')} tuned={tuned}>
      {problem}
      <p className={`${text} mb-5 sm:mb-8`}>{closed ? words('waitlist.before') : joinWords('intro')}</p>
      <WaitlistForm onTune={setTuned} />
    </Poster>
  )
}
