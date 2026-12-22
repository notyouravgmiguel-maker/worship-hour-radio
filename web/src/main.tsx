import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './install'
import App from './App'
import './index.css'

// ScrollRestoration in App keeps places by page. A new visit starts at the top; only a reload or going back returns to the old place.
const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
if (visit?.type === 'navigate') {
  try {
    sessionStorage.removeItem('react-router-scroll-positions')
  } catch {
    // Storage is blocked, so nothing was kept
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Not while developing: it would serve yesterday's code
if (import.meta.env.PROD) navigator.serviceWorker?.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
