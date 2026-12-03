import { useState, type ReactElement } from 'react'
import { defaultStorage, saveItem } from '../domain/persistence.ts'
import { DEVICE_KEY } from '../domain/storeKeys.ts'
import { useStorageSession } from './storageSessionContext.ts'
import { LeafIcon, MoonIcon, SunIcon } from './icons.tsx'

type Theme = 'light' | 'dark' | 'floresta'

function storedTheme(value: string | undefined): Theme {
  switch (value) {
    case 'dark':
      return 'dark'
    case 'floresta':
      return 'floresta'
    default:
      return 'light'
  }
}

function after(theme: Theme): Theme {
  switch (theme) {
    case 'light':
      return 'dark'
    case 'dark':
      return 'floresta'
    case 'floresta':
      return 'light'
  }
}

function named(theme: Theme): { label: string, title: string, icon: ReactElement } {
  switch (theme) {
    case 'light':
      return { label: 'Mudar para modo claro', title: 'Modo claro', icon: <SunIcon /> }
    case 'dark':
      return { label: 'Mudar para modo escuro', title: 'Modo escuro', icon: <MoonIcon /> }
    case 'floresta':
      return { label: 'Mudar para modo floresta', title: 'Modo floresta', icon: <LeafIcon /> }
  }
}

export function ThemeToggle() {
  const session = useStorageSession()
  const [theme, setTheme] = useState<Theme>(() => storedTheme(document.documentElement.dataset.theme))
  const next = after(theme)
  const { label, title, icon } = named(next)

  function toggle() {
    document.documentElement.dataset.theme = next
    saveItem(session, defaultStorage(), DEVICE_KEY.theme, next)
    setTheme(next)
  }

  return (
    <button type="button" className="icon-btn theme-toggle" onClick={toggle} aria-label={label} title={title}>
      {icon}
    </button>
  )
}
