import type { Plugin } from 'vite'
import { DEVICE_ADDRESS } from '../src/modules/storage/addresses.ts'

const PLACEHOLDERS = { '%THEME_KEY%': DEVICE_ADDRESS.theme, '%SIDEBAR_KEY%': DEVICE_ADDRESS.sidebar } as const

export function injectDeviceKeys(html: string): string {
  return Object.entries(PLACEHOLDERS).reduce((page, [placeholder, key]) => {
    if (!page.includes(placeholder)) throw new Error(`index.html has no ${placeholder} for ${key}`)
    return page.replaceAll(placeholder, JSON.stringify(key))
  }, html)
}

export const deviceKeysHtml = (): Plugin => ({
  name: 'workout-device-keys',
  transformIndexHtml: { order: 'pre', handler: injectDeviceKeys },
})
