import { useState, type ReactElement } from 'react'
import { defaultStorage } from '../modules/storage/currentStorage.ts'
import { saveItem } from '../modules/storage/storageText.ts'
import { DEVICE_ADDRESS } from '../modules/storage/addresses.ts'
import { useStorageSession } from './storageSessionContext.ts'
import { LeafIcon, MoonIcon, SunIcon } from './icons.tsx'

type Theme = 'light' | 'dark' | 'floresta'

type ThemeStep = { next: Theme, label: string, title: string, icon: ReactElement }

const THEMES: Record<Theme, ThemeStep> = {
  light: { next: 'dark', label: 'Mudar para modo claro', title: 'Modo claro', icon: <SunIcon /> },
  dark: { next: 'floresta', label: 'Mudar para modo escuro', title: 'Modo escuro', icon: <MoonIcon /> },
  floresta: { next: 'light', label: 'Mudar para modo floresta', title: 'Modo floresta', icon: <LeafIcon /> },
}

function isTheme(value: string | undefined): value is Theme {
  return value !== undefined && Object.hasOwn(THEMES, value)
}

function themeOf(value: string | undefined): Theme {
  return isTheme(value) ? value : 'light'
}

export function ThemeToggle() {
  const session = useStorageSession()
  const [theme, setTheme] = useState<Theme>(() => themeOf(document.documentElement.dataset.theme))
  const next = THEMES[theme].next
  const { label, title, icon } = THEMES[next]

  function toggle() {
    document.documentElement.dataset.theme = next
    saveItem(session, defaultStorage(), DEVICE_ADDRESS.theme, next)
    setTheme(next)
  }

  return (
    <button type="button" className="icon-btn theme-toggle" onClick={toggle} aria-label={label} title={title}>
      {icon}
    </button>
  )
}
