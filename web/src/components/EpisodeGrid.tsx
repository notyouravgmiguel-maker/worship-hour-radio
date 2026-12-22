import { Link } from 'react-router'
import type { PlayerControls } from '../App'
import type { Episode } from '../content'
import { asset, episodeInfo } from '../lib'
import { PlayButton } from './PlayButton'

export function EpisodeGrid({ episodes, playingSlug, toggle }: { episodes: Episode[] } & PlayerControls) {
  return (
    <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
      {episodes.map((episode) => (
        <li key={episode.slug} className="group relative">
          <div className="overflow-hidden rounded-2xl bg-line">
            <img
              src={asset(`covers/${episode.cover}.webp`)}
              alt={episode.programme}
              width={640}
              height={640}
              loading="lazy"
              className="aspect-square w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03] motion-reduce:transition-none"
            />
          </div>
          <div className="mt-4 flex items-start justify-between gap-4">
            <div>
              <h3 className="text-xl leading-snug wrap-anywhere">
                {/* The link covers the whole card; the play button sits above it */}
                <Link to={`/episodes/${episode.slug}/`} className="underline-offset-4 after:absolute after:inset-0 after:rounded-2xl hover:underline">{episode.title}</Link>
              </h3>
              <p className="mt-1.5 text-slate">{episodeInfo(episode)}</p>
            </div>
            <PlayButton
              episode={episode}
              playing={playingSlug === episode.slug}
              onToggle={toggle}
              label=""
              className="relative grid size-12 shrink-0 cursor-pointer place-items-center rounded-full bg-fg text-page transition hover:bg-amber hover:text-ink active:scale-95"
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
