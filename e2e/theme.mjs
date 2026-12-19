import { chromium } from 'playwright'
import { DEVICE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { appUrl, assert, openFresh, openPage, reloadApp, REAL_CLOCK } from './_driver.mjs'
import { closeSettings, openSettings, setTheme } from './_settings.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { expectErrors: [/^Reading workout-tracking:(sync|synced-text|rest) failed, so this page leaves it as it is/, /^Reading workout-tracking:(exercises|workout-plans|workout-sessions|equipment|settings) failed/], mobile: false, today: REAL_CLOCK })
await openFresh(page, URL)

assert(await page.getByRole('button', { name: /Mudar para modo/ }).count() === 0, 'no theme toggle shows anywhere')
const settings = await openSettings(page)
assert(await settings.getByRole('radio', { name: 'Claro' }).isChecked(), 'Definições starts on Claro')
await settings.getByRole('radio', { name: 'Escuro' }).check()
assert(await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'picking Escuro applies dark at once, with the panel still open')
await closeSettings(page)

await page.addInitScript(() => {
  document.addEventListener('readystatechange', () => {
    if (document.readyState === 'interactive') window.__themeBeforeApp = document.documentElement.dataset.theme
  })
})
await reloadApp(page)
assert(await page.evaluate(() => window.__themeBeforeApp) === 'dark', 'index.html paints the stored dark theme before the app script runs')
assert(await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'the dark theme survives a reload')

await setTheme(page, 'Floresta')
assert(await page.evaluate(() => document.documentElement.dataset.theme) === 'floresta', 'picking Floresta moves on from dark')
assert(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme) === 'dark', 'floresta is a dark colour scheme')
await reloadApp(page)
assert(await page.evaluate(() => window.__themeBeforeApp) === 'floresta', 'index.html paints the stored floresta theme before the app script runs')

await setTheme(page, 'Claro')
await page.emulateMedia({ colorScheme: 'dark' })
await reloadApp(page)
assert(await page.evaluate(() => window.__themeBeforeApp) === 'light', 'index.html paints the stored light theme over a dark system preference')

for (const unknown of ['sepia', 'toString']) {
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [DEVICE_ADDRESS.theme, unknown])
  await reloadApp(page)
  const panel = await openSettings(page)
  assert(await panel.getByRole('radio', { name: 'Claro' }).isChecked(), `a stored ${unknown} reads as light`)
  await closeSettings(page)
}
await page.addInitScript(() => {
  Storage.prototype.getItem = () => {
    throw new DOMException('storage blocked', 'SecurityError')
  }
})
await page.emulateMedia({ colorScheme: 'dark' })
await reloadApp(page)
assert(await page.evaluate(() => window.__themeBeforeApp) === 'dark', 'index.html follows a dark system preference when storage throws')

noErrors()
await browser.close()
