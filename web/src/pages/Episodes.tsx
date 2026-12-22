import { Search } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { usePlayer } from '../App'
import { EpisodeGrid } from '../components/EpisodeGrid'
import { episodes, words } from '../content'
import { hasSamples, searchEpisodes } from '../lib'

export function Episodes() {
  const player = usePlayer()
  const programmes = [...new Set(episodes.map((e) => e.programme))]
  // Kept in the address, so a search can be shared and survives the back button
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const programme = params.get('programme') ?? ''
  const found = searchEpisodes(episodes, query, programme)

  // The search button at the top leads here
  const box = useRef<HTMLInputElement>(null)
  const { key, state } = useLocation()
  useEffect(() => {
    if (state?.search) box.current?.focus()
  }, [key, state])

  useEffect(() => {
    document.title = 'Episodes | Worship Hour Radio'
  }, [])

  function change(name: string, value: string) {
    setParams(
      (old) => {
        if (value) old.set(name, value)
        else old.delete(name)
        return old
      },
      { replace: true, preventScrollReset: true },
    )
  }

  return (
    <div className="wrap min-h-svh pt-20 pb-6 sm:pt-40 sm:pb-20">
      <h1 className="text-3xl leading-[1.05] sm:text-5xl">{words('episodes.title')}</h1>
      {hasSamples(episodes) && <p className="mt-3 text-slate">Sample episodes, shown until the real ones are uploaded.</p>}
      <label className="relative mt-5 block max-w-xl sm:mt-8">
        <span className="sr-only">Search episodes</span>
        <Search size={20} aria-hidden className="absolute top-4 left-5 text-slate" />
        <input
          ref={box}
          type="search"
          value={query}
          onChange={(e) => change('q', e.target.value)}
          placeholder="Search by title, topic or name"
          className="h-13 w-full rounded-full border border-slate bg-card pr-5 pl-13 text-base placeholder:text-slate"
        />
      </label>
      <div role="group" aria-label="Programme" className="mt-4 flex gap-2 max-md:-mx-5 max-md:overflow-x-auto max-md:px-5 max-md:[scrollbar-width:none] md:flex-wrap">
        {['', ...programmes].map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={programme === name}
            onClick={() => change('programme', name)}
            className="min-h-11 shrink-0 cursor-pointer rounded-full border border-line px-4 font-semibold hover:bg-tint aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:text-page"
          >
            {name || 'All'}
          </button>
        ))}
      </div>
      <p role="status" className="mt-5 text-slate sm:mt-8">
        {found.length === 1 ? '1 episode' : `${found.length} episodes`}
      </p>
      {found.length > 0 ? (
        <>
          <h2 className="sr-only">Results</h2>
          <EpisodeGrid episodes={found} {...player} />
        </>
      ) : episodes.length === 0 ? (
        <p className="mt-6 text-lg">The first episodes are on their way.</p>
      ) : (
        <div className="mt-6">
          <p className="text-lg">Nothing matches that yet. Try another word.</p>
          <button type="button" onClick={() => setParams({}, { replace: true, preventScrollReset: true })} className="pill mt-5 bg-fg text-page hover:bg-fg/85">Show all episodes</button>
          <h2 className="mt-12 text-2xl">Or play one of these</h2>
          <EpisodeGrid episodes={episodes.slice(0, 4)} {...player} />
        </div>
      )}
    </div>
  )
}
