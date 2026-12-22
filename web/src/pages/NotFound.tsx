import { useEffect } from 'react'
import { Link } from 'react-router'

export function NotFound() {
  useEffect(() => {
    document.title = 'Page not found | Worship Hour Radio'
  }, [])
  return (
    <div className="wrap min-h-svh pt-20 pb-6 sm:pt-40 sm:pb-20">
      <h1 className="text-4xl sm:text-5xl">We could not find that page</h1>
      <p className="mt-4 max-w-md text-lg text-slate">The link may be old, or the episode may have been moved.</p>
      <Link to="/episodes/" className="pill mt-7 bg-fg text-page hover:bg-fg/85">See all episodes</Link>
    </div>
  )
}
