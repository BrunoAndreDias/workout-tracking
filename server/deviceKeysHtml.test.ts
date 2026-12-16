import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEVICE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { injectDeviceKeys } from './deviceKeysHtml.ts'

const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

describe('injectDeviceKeys', () => {
  it('makes index.html read the theme and the sidebar fold from their device addresses', () => {
    const html = injectDeviceKeys(indexHtml)
    expect(html).toContain(`localStorage.getItem(${JSON.stringify(DEVICE_ADDRESS.theme)})`)
    expect(html).toContain(`localStorage.getItem(${JSON.stringify(DEVICE_ADDRESS.sidebar)})`)
  })

  it('leaves no device key typed by hand in index.html', () => {
    expect(indexHtml).not.toContain(DEVICE_ADDRESS.theme)
    expect(indexHtml).not.toContain(DEVICE_ADDRESS.sidebar)
  })

  it('refuses a page without a placeholder', () => {
    expect(() => injectDeviceKeys('<p>Treino</p>')).toThrow(/%THEME_KEY%/)
    expect(() => injectDeviceKeys('<p>%THEME_KEY%</p>')).toThrow(/%SIDEBAR_KEY%/)
  })
})
