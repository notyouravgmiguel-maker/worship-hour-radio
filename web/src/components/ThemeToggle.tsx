import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'

const root = document.documentElement

/** The starting theme is set in index.html: the visitor's last choice, else their device setting. */
export function ThemeToggle() {
  const [theme, setTheme] = useState(root.dataset.theme)
  const next = theme === 'dark' ? 'light' : 'dark'
  const Icon = next === 'dark' ? Moon : Sun

  function change() {
    root.dataset.theme = next
    setTheme(next)
    try {
      localStorage.setItem('theme', next)
    } catch {
      // Storage is blocked: the choice lasts until the page is reloaded
    }
  }

  return (
    <button type="button" onClick={change} aria-label={`Switch to ${next} mode`} className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full text-white hover:bg-white/10">
      <Icon size={22} aria-hidden />
    </button>
  )
}
