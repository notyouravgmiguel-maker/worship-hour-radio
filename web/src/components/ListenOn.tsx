import { platforms, type Episode } from '../content'
import { listenOn } from '../lib'
import { BrandLogo, brandName } from './BrandLogo'

/** The heading and platform names, for the home page, the player and the episode page. */
export function ListenOn({ episode, className = '', onLeave }: { episode?: Episode; className?: string; onLeave?: () => void }) {
  const { live, list } = listenOn(platforms, episode)
  return (
    <div className={className}>
      <p className="opacity-75">{live ? 'Listen on' : 'Coming soon to'}</p>
      <ul className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
        {list.map(({ brand, url }) => {
          const inner = (
            <>
              {/* The Amazon Music mark already spells out its name */}
              <BrandLogo brand={brand} color={brand === 'amazonmusic' ? 'currentColor' : undefined} className={brand === 'amazonmusic' ? '-my-3 size-14' : 'size-6 shrink-0'} />
              <span className="sr-only">{brandName(brand)}</span>
            </>
          )
          return (
            <li key={brand} className="relative">
              {url ? (
                <a href={url} target="_blank" rel="noreferrer" onClick={onLeave} className="flex min-h-11 min-w-11 items-center justify-center rounded-xl transition hover:scale-110 active:scale-95">{inner}</a>
              ) : (
                <span className="flex min-h-11 items-center">{inner}</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
