import { asset } from '../lib'

/** Who made the site. The logo takes the colour of the text around it, so it shows in light and dark mode */
export function BuiltBy({ className = '' }: { className?: string }) {
  const mask = `url("${asset('099studios.webp')}") center / contain no-repeat`
  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`}>
      Built by
      <a href="https://099labs.name.ng/" target="_blank" rel="noreferrer" aria-label="099 Studios" className="py-1 transition-opacity hover:opacity-75 active:opacity-60">
        <span className="block aspect-[482/120] w-40 bg-current" style={{ mask, WebkitMask: mask }} />
      </a>
    </p>
  )
}
