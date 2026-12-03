import type { Plugin } from 'vite'
import { DEVICE_ADDRESS } from '../src/modules/storage/addresses.ts'

const PLACEHOLDER = '%THEME_KEY%'

export function injectThemeKey(html: string): string {
  if (!html.includes(PLACEHOLDER)) throw new Error(`index.html has no ${PLACEHOLDER} for the theme key`)
  return html.replaceAll(PLACEHOLDER, JSON.stringify(DEVICE_ADDRESS.theme))
}

export const themeKeyHtml = (): Plugin => ({
  name: 'workout-theme-key',
  transformIndexHtml: { order: 'pre', handler: injectThemeKey },
})
