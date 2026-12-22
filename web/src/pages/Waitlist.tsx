import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { waitlist, WaitlistForm } from '../components/WaitlistForm'
import { words } from '../content'

/** Joining, and where the links in the emails lead: ?confirm=... and ?leave=... */
export function Waitlist() {
  const [params] = useSearchParams()
  const confirm = params.get('confirm')
  const leave = params.get('leave')
  const [state, setState] = useState<'open' | 'busy' | 'done'>(confirm ? 'busy' : 'open')
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = `${words('waitlist.title')} | Worship Hour Radio`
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

  const page = 'wrap min-h-[80svh] pt-20 pb-6 sm:pt-40 sm:pb-20'
  const title = 'max-w-2xl text-3xl leading-[1.05] sm:text-6xl'
  const text = 'mt-2 max-w-xl text-lg text-pretty text-slate sm:mt-5'

  // Leaving takes a press: some mail programs open every link by themselves
  if (leave && state !== 'done') {
    return (
      <div className={page}>
        <h1 className={title}>Leave the waitlist?</h1>
        <p className={text}>We will delete your email address and stop writing to you.</p>
        <button type="button" onClick={() => state !== 'busy' && send({ leave })} aria-disabled={state === 'busy'} className="pill mt-6 bg-amber text-ink hover:bg-fg hover:text-page aria-disabled:opacity-60">
          {state === 'busy' ? 'One moment…' : 'Yes, take me off'}
        </button>
        <p role="alert" className="mt-4 font-semibold">{error}</p>
      </div>
    )
  }
  if ((confirm || leave) && !error) {
    return (
      <div className={page} role="status">
        <h1 className={title}>{state === 'busy' ? 'One moment…' : leave ? 'You are off the list' : 'You are on the list'}</h1>
        {state === 'done' && <p className={text}>{leave ? 'Your email address is deleted. You can still listen here at any time.' : 'We will write when the next episode comes out.'}</p>}
        {state === 'done' && <Link to="/episodes/" className="pill mt-6 bg-amber text-ink hover:bg-fg hover:text-page">See the episodes</Link>}
      </div>
    )
  }
  return (
    <div className={page}>
      <h1 className={title}>{words('waitlist.title')}</h1>
      <p className={text}>{words('waitlist.intro')}</p>
      {error && <p role="alert" className="mt-6 max-w-xl rounded-xl border-2 border-fg bg-card p-4 font-semibold">{error}</p>}
      <div className="mt-6 max-w-xl rounded-3xl bg-amber p-5 text-ink sm:mt-10 sm:p-8"><WaitlistForm /></div>
    </div>
  )
}
