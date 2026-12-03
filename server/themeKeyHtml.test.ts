import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEVICE_KEY } from '../src/domain/storeKeys.ts'
import { injectThemeKey } from './themeKeyHtml.ts'

const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

describe('injectThemeKey', () => {
  it('makes index.html read the theme from DEVICE_KEY.theme', () => {
    const html = injectThemeKey(indexHtml)
    expect(html).toContain(`localStorage.getItem(${JSON.stringify(DEVICE_KEY.theme)})`)
  })

  it('leaves no theme key typed by hand in index.html', () => {
    expect(indexHtml).not.toContain(DEVICE_KEY.theme)
  })

  it('refuses a page without the placeholder', () => {
    expect(() => injectThemeKey('<p>Treino</p>')).toThrow(/%THEME_KEY%/)
  })
})
