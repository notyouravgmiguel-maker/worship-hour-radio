import { Link } from 'react-router'
import type { PlayerControls } from '../App'
import type { Episode } from '../content'
import { coverImage, episodeInfo } from '../lib'
import { PlayButton } from './PlayButton'

/** Cards on larger screens. On a phone a list of rows, or with swipe a line of covers to slide through. */
export function EpisodeGrid({ episodes, playingSlug, toggle, swipe }: { episodes: Episode[]; swipe?: boolean } & PlayerControls) {
  return (
    <ul className={`mt-4 md:mt-8 md:grid md:grid-cols-2 md:gap-x-6 md:gap-y-10 lg:grid-cols-4 ${swipe ? 'swipe' : 'max-md:divide-y max-md:divide-line'}`}>
      {episodes.map((episode) => (
        <li key={episode.slug} className={`group relative ${swipe ? 'max-md:w-44 max-md:sm:w-60' : 'max-md:grid max-md:grid-cols-[4.5rem_minmax(0,1fr)] max-md:items-center max-md:gap-4 max-md:py-3'}`}>
          <div className="overflow-hidden rounded-2xl bg-line">
            <img
              src={coverImage(episode)}
              alt={episode.programme}
              width={640}
              height={640}
              loading="lazy"
              className="aspect-square w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03] motion-reduce:transition-none"
            />
          </div>
          <div className={`flex justify-between gap-3 md:mt-4 md:items-start md:gap-4 ${swipe ? 'max-md:mt-3' : 'max-md:items-center'}`}>
            <div>
              <h3 className="text-xl leading-snug wrap-anywhere max-md:line-clamp-2 max-md:text-base">
                {/* The link covers the whole card; the play button sits above it */}
                <Link to={`/episodes/${episode.slug}/`} className="underline-offset-4 after:absolute after:inset-0 after:rounded-2xl hover:underline">{episode.title}</Link>
              </h3>
              <p className="mt-1 text-slate max-md:text-sm md:mt-1.5">{episodeInfo(episode)}</p>
            </div>
            <PlayButton
              episode={episode}
              playing={playingSlug === episode.slug}
              onToggle={toggle}
              label=""
              className={`relative grid size-12 shrink-0 cursor-pointer place-items-center rounded-full bg-fg text-page transition hover:bg-amber hover:text-ink active:scale-95 ${swipe ? 'max-md:absolute max-md:top-3 max-md:right-3 max-md:shadow-lg' : ''}`}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
