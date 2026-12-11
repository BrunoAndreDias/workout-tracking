import { createContext, useContext } from 'react'
import type { Dispatch } from 'react'
import type { Settings, SettingsChange } from '../modules/settings/settings.ts'

interface SettingsStore {
  readonly state: Settings
  readonly dispatch: Dispatch<SettingsChange>
}

export const SettingsContext = createContext<SettingsStore | null>(null)

export function useSettings(): SettingsStore {
  const store = useContext(SettingsContext)
  if (!store) throw new Error('useSettings must be used inside a SettingsContext provider')
  return store
}
