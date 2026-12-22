import { asset } from '../lib'

const heights = { logo: 298, 'logo-full': 363, 'logo-outline': 298 }

/** Drawn with <use>, not <img>, so the gold follows the light and dark palettes. */
export function Logo({ file, label, className = '' }: { file: keyof typeof heights; label?: string; className?: string }) {
  return (
    <svg viewBox={`0 0 1008 ${heights[file]}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label} className={`max-w-full text-amber ${className}`}>
      <use href={`${asset(`${file}.svg`)}#logo`} />
    </svg>
  )
}
