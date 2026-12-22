type InstallPrompt = Event & { prompt: () => Promise<unknown> }

let waiting: InstallPrompt | null = null
const listeners = new Set<() => void>()

function change(next: InstallPrompt | null) {
  waiting = next
  listeners.forEach((tell) => tell())
}

// The browser offers this once, early, so it is caught here and kept until someone opens More
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  change(e as InstallPrompt)
})
addEventListener('appinstalled', () => change(null))

export const installPrompt = () => waiting
/** Apple has no install button for sites to call. An iPad says it is a Mac, but no Mac has a touch screen */
export const apple = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
export const installed = () => matchMedia('(display-mode: standalone)').matches
export function onInstallChange(tell: () => void) {
  listeners.add(tell)
  return () => {
    listeners.delete(tell)
  }
}
