import type { Plugin } from 'vite'
import { DEVICE_KEY } from '../src/domain/storeKeys.ts'

const PLACEHOLDER = '%THEME_KEY%'

export function injectThemeKey(html: string): string {
  if (!html.includes(PLACEHOLDER)) throw new Error(`index.html has no ${PLACEHOLDER} for the theme key`)
  return html.replaceAll(PLACEHOLDER, JSON.stringify(DEVICE_KEY.theme))
}

export const themeKeyHtml = (): Plugin => ({
  name: 'workout-theme-key',
  transformIndexHtml: { order: 'pre', handler: injectThemeKey },
})
