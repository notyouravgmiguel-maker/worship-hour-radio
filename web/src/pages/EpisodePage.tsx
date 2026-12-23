import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { usePlayer } from '../App'
import { Comments } from '../components/Comments'
import { EpisodeGrid } from '../components/EpisodeGrid'
import { ListenOn } from '../components/ListenOn'
import { PlayButton } from '../components/PlayButton'
import { Share } from '../components/Share'
import { contact, episodes, words } from '../content'
import { coverImage, episodeInfo } from '../lib'
import { NotFound } from './NotFound'

export function EpisodePage() {
  const { slug } = useParams()
  const { playingSlug, toggle } = usePlayer()
  const episode = episodes.find((e) => e.slug === slug)

  useEffect(() => {
    if (episode) document.title = `${episode.title} | Worship Hour Radio`
  }, [episode])

  if (!episode) return <NotFound />

  const others = episodes.filter((e) => e !== episode)
  // Same programme first
  const more = [...others.filter((e) => e.programme === episode.programme), ...others.filter((e) => e.programme !== episode.programme)].slice(0, 4)

  return (
    <div className="wrap pt-20 pb-6 sm:pt-36 sm:pb-20">
      <article className="grid grid-cols-1 gap-5 sm:gap-10 md:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:gap-16">
        <img src={coverImage(episode)} alt="" width={640} height={640} className="aspect-square w-full max-w-sm rounded-3xl bg-line max-md:mx-auto max-md:max-w-60" />
        <div>
          <Link to={`/episodes/?programme=${encodeURIComponent(episode.programme)}`} className="inline-block py-2 text-slate underline underline-offset-4 hover:text-fg">{episode.programme}</Link>
          <h1 className="mt-1 text-3xl leading-tight wrap-anywhere sm:text-5xl sm:leading-[1.05]">{episode.title}</h1>
          <p className="mt-3 text-slate">{episodeInfo(episode)}</p>
          <PlayButton episode={episode} playing={playingSlug === episode.slug} onToggle={toggle} className="pill mt-7 bg-amber px-8 text-lg text-ink active:scale-[0.97]" />
          <div className="mt-6">
            <Share episode={episode} />
          </div>
          <ListenOn episode={episode} />
          {contact.whatsappChannel && (
            <a href={contact.whatsappChannel} target="_blank" rel="noreferrer" className="inline-block py-2 font-semibold underline underline-offset-4">Follow us on WhatsApp for new episodes</a>
          )}
          <h2 className="mt-8 text-2xl">About this episode</h2>
          {episode.notes.map((note) => (
            <p key={note} className="mt-3 max-w-prose text-lg text-pretty text-slate">{note}</p>
          ))}
          {episode.transcript && (
            <details className="mt-8 border-y border-line">
              <summary className="min-h-14 cursor-pointer py-4 font-display text-xl font-bold">Transcript</summary>
              <p className="max-w-prose pb-6 text-lg whitespace-pre-line text-slate">{episode.transcript}</p>
            </details>
          )}
        </div>
      </article>
      {words('feature.comments') === 'on' && <Comments key={episode.slug} episode={episode} />}
      {more.length > 0 && (
        <section className="mt-10 sm:mt-20">
          <h2 className="text-3xl">More to hear</h2>
          <EpisodeGrid episodes={more} playingSlug={playingSlug} toggle={toggle} />
        </section>
      )}
    </div>
  )
}
