import { chromium } from 'playwright'
import { appUrl, assert, openFresh, openPage, reloadApp } from './_driver.mjs'
const URL = appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser)
await openFresh(page, URL)

await page.getByRole('button', { name: 'Mudar para modo escuro' }).click()
assert(await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'the toggle switches to dark')

await page.addInitScript(() => {
  document.addEventListener('readystatechange', () => {
    if (document.readyState === 'interactive') window.__themeBeforeApp = document.documentElement.dataset.theme
  })
})
await reloadApp(page)
assert(await page.evaluate(() => window.__themeBeforeApp) === 'dark', 'index.html paints the stored dark theme before the app script runs')
assert(await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'the dark theme survives a reload')

await page.getByRole('button', { name: 'Mudar para modo claro' }).click()
await reloadApp(page)
assert(await page.evaluate(() => window.__themeBeforeApp) === 'light', 'index.html paints the stored light theme on the next load')
noErrors()
await browser.close()
