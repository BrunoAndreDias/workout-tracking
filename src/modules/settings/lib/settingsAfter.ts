import { changeSettings, freshSettings } from './settings.ts'
import type { Settings, SettingsChange } from './settings.ts'

function withChange(settings: Settings, change: SettingsChange): Settings {
  const next = changeSettings(settings, change)
  switch (next.kind) {
    case 'accepted':
      return next.settings
    case 'unchanged':
      return settings
    case 'refused':
      throw new Error(`Settings change ${next.reason.change} refused: ${next.reason.rule}`)
  }
}

export const settingsAfter = (...changes: readonly SettingsChange[]): Settings => changes.reduce(withChange, freshSettings())
