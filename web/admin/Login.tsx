import { Eye, EyeOff } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Logo } from '../src/components/Logo'
import { asset } from '../src/lib'
import { call } from './api'

/** Over the page, so nothing that was typed is lost when a sign-in runs out */
export function Login({ invite, onDone }: { invite?: string; onDone: (email: string) => void }) {
  const [invited, setInvited] = useState(invite)
  const [code, setCode] = useState(false)
  const first = code || Boolean(invited)
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function go(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = { ...Object.fromEntries(new FormData(e.currentTarget)), ...(invited && { invite: invited }) }
    setBusy(true)
    setError('')
    try {
      const { email } = await call('session.php', form)
      onDone(email)
      dispatchEvent(new Event('signed-in'))
    } catch (problem) {
      setError((problem as Error).message)
      setBusy(false)
    }
  }

  const box = 'field min-h-14 text-lg'
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#0c1424]">
      <picture>
        <source media="(max-aspect-ratio: 1/1)" srcSet={asset('idanre-tall.avif')} />
        <img src={asset('idanre-wide.avif')} alt="" className="fixed inset-0 size-full object-cover opacity-70" />
      </picture>
      <div className="fixed inset-0 bg-linear-to-t from-[#0c1424] via-[#0c1424]/50 to-[#0c1424]/20 md:bg-linear-to-r" />
      <main className="relative flex min-h-svh flex-col justify-between gap-10 p-4 pt-10 md:grid md:grid-cols-2 md:items-center md:p-12">
        <div className="px-2 text-white md:max-w-md">
          <Logo file="logo-full" label="Worship Hour Radio" className="h-16 w-auto text-[#f4b613] md:h-24" />
          <p className="mt-6 font-display text-4xl leading-[1.05] font-bold text-balance md:text-6xl">Your station is in here.</p>
        </div>
        <form onSubmit={go} className="w-full max-w-md justify-self-end rounded-[2rem] bg-card p-6 shadow-2xl transition duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] max-md:mx-auto sm:p-8 starting:translate-y-6 starting:opacity-0 motion-reduce:transition-none">
          <h1 className="text-3xl">{first ? 'Make your password' : 'Welcome back'}</h1>
          <p className="mt-2 text-pretty text-slate">
            {invited ? 'You are on the team. Choose a password, and use it with your email from now on.' : first ? 'For your first time here, or when you forgot your password. The setup code is in the file worship-hour.env on your hosting.' : 'Sign in to look after Worship Hour Radio.'}
          </p>
          {code && !invited && (
            <label className="mt-6 block font-semibold">
              Setup code
              <input name="setup_code" type="password" required autoComplete="off" className={box} />
            </label>
          )}
          {!invited && (
            <label className="mt-5 block font-semibold">
              Email
              <input name="email" type="email" required maxLength={190} autoComplete="username" className={box} />
            </label>
          )}
          <div className="mt-5">
            <label htmlFor="password" className="font-semibold">{first ? 'New password' : 'Password'}</label>
            <div className="relative">
              <input id="password" name="password" type={visible ? 'text' : 'password'} required minLength={first ? 10 : undefined} maxLength={72} autoComplete={first ? 'new-password' : 'current-password'} aria-describedby={first ? 'length' : undefined} className={`${box} pr-14`} />
              <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide the password' : 'Show the password'} className="absolute inset-y-0 right-1 grid w-12 cursor-pointer place-items-center text-slate">
                {visible ? <EyeOff size={22} aria-hidden /> : <Eye size={22} aria-hidden />}
              </button>
            </div>
            {first && <p id="length" className="mt-1.5 text-slate">At least 10 letters or numbers.</p>}
          </div>
          <p role="alert" className="mt-4 rounded-xl border-2 border-fg p-3 font-semibold empty:hidden">{error}</p>
          <button type="submit" aria-disabled={busy} className="pill mt-6 min-h-14 w-full bg-amber text-lg text-ink hover:bg-fg hover:text-page aria-disabled:opacity-60">
            {busy ? 'One moment…' : first ? 'Save and come in' : 'Come in'}
          </button>
          <button
            type="button"
            onClick={() => {
              setCode(!first)
              setInvited(undefined)
              setError('')
            }}
            className="mt-3 min-h-11 w-full cursor-pointer font-semibold text-slate underline underline-offset-4"
          >
            {first ? 'I already have a password' : 'First time here, or forgot your password?'}
          </button>
        </form>
      </main>
    </div>
  )
}
