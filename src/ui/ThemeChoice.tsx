import { useId, useState } from 'react'
import { DEVICE_ADDRESS } from '../modules/storage/addresses.ts'
import { useStorageSession } from './storageSessionContext.ts'

type Theme = 'light' | 'dark' | 'floresta'

const THEMES: readonly { readonly id: Theme; readonly label: string }[] = [
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Escuro' },
  { id: 'floresta', label: 'Floresta' },
]

function themeOf(value: string | undefined): Theme {
  return THEMES.find((theme) => theme.id === value)?.id ?? 'light'
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
}

export function ThemeChoice() {
  const session = useStorageSession()
  const headingId = useId()
  const [theme, setTheme] = useState<Theme>(() => themeOf(document.documentElement.dataset.theme))

  function pick(next: Theme) {
    applyTheme(next)
    session.saveDeviceValue(DEVICE_ADDRESS.theme, next)
    setTheme(next)
  }

  return (
    <section aria-labelledby={headingId}>
      <div className="settings-head">
        <h3 id={headingId} className="settings-title">Aparência</h3>
      </div>
      <div role="radiogroup" aria-labelledby={headingId} className="segmented">
        {THEMES.map(({ id, label }) => (
          <label key={id} className="segment">
            <input type="radio" name="theme" value={id} checked={theme === id} onChange={() => pick(id)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </section>
  )
}
