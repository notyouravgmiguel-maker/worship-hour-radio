import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'

const root = document.documentElement

/** The starting theme is set in index.html: the visitor's last choice, else their device setting. */
export function useTheme() {
  const [theme, setTheme] = useState(root.dataset.theme)
  const next = theme === 'dark' ? 'light' : 'dark'
  function change() {
    root.dataset.theme = next
    document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = getComputedStyle(root).getPropertyValue('--color-ink')
    setTheme(next)
    try {
      localStorage.setItem('theme', next)
    } catch {
      // Storage is blocked: the choice lasts until the page is reloaded
    }
  }

  return { theme, next, change }
}

export function ThemeToggle() {
  const { next, change } = useTheme()
  const Icon = next === 'dark' ? Moon : Sun

  return (
    <button type="button" onClick={change} aria-label={`Switch to ${next} mode`} className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full text-white hover:bg-white/10">
      <Icon size={22} aria-hidden />
    </button>
  )
}
