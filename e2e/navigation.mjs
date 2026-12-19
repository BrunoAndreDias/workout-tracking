import { chromium } from 'playwright'
import { appUrl, assert, homeTitle, loadApp, longDate, openFresh, openPage, openWorkoutTab, todayIso, FIXED_TODAY } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, expectErrors: [], today: FIXED_TODAY })
await openFresh(page, URL)

const sections = page.getByRole('navigation', { name: 'Secções' })
const section = (name) => sections.getByRole('button', { name, exact: true })
const tabs = page.getByRole('navigation', { name: 'Treino' })
const home = homeTitle(page)
const current = async (button) => (await button.getAttribute('aria-current')) === 'page'
const onHome = async () => (await home.count()) === 1 && (await tabs.count()) === 0 && (await current(section('Início')))
const dateTitle = () => page.locator('.date-title').first().textContent()
const scrolled = () => page.evaluate(() => window.scrollY)

assert(await page.title() === 'Treino', 'the page title is Treino')
await home.waitFor()
assert(await onHome(), 'a bare URL opens Início, current in the Secções bar')

for (const hash of ['#inicio', '#relogio', `#relogio/${todayIso()}`, '#nada']) {
  await loadApp(page, URL + hash)
  await sections.waitFor()
  assert(await onHome(), `${hash} opens Início`)
}

await loadApp(page, `${URL}#treino`)
await tabs.waitFor()
assert(await current(section('Treino')) && await current(tabs.getByRole('button', { name: 'Registo' })), '#treino opens Treino on Registo')
assert(await dateTitle() === longDate.format(new Date(`${FIXED_TODAY}T12:00:00`)), 'on today')
assert(await page.getByRole('heading', { name: 'Treino', level: 2, exact: true }).count() === 0 && await page.getByRole('heading', { name: 'Treino', level: 1, exact: true }).count() === 1, 'a phone shows no big Treino title, only the h1 for screen readers')
assert(await page.locator('.section-tabs').getByRole('button', { name: 'Definições' }).count() === 1 && await page.getByRole('button', { name: 'Definições' }).count() === 1, 'and Definições sits at the right end of the tabs row, once')

await loadApp(page, `${URL}#treino/2026-05-01`)
assert(await dateTitle() === longDate.format(new Date(2026, 4, 1)), 'a dated #treino hash opens Treino on that date')

await openWorkoutTab(page, 'Material')
await page.evaluate(() => window.scrollTo(0, 400))
await openWorkoutTab(page, 'Plano de treino')
assert(await scrolled() === 0, 'switching tabs scrolls to the top of the new page')

await section('Início').click()
await home.waitFor()
assert(await onHome() && page.url().endsWith('#inicio'), 'the Secções bar opens Início')
assert(await page.locator('.top-bar').getByRole('button', { name: 'Definições' }).count() === 1 && await page.getByRole('button', { name: 'Definições' }).count() === 1, 'Início keeps Definições at its top right')
await section('Treino').click()
await tabs.waitFor()
assert(await current(tabs.getByRole('button', { name: 'Plano de treino' })), 'and back on Treino the last tab is still open')
await openWorkoutTab(page, 'Registo')
assert(await dateTitle() === longDate.format(new Date(2026, 4, 1)) && page.url().endsWith('#treino/2026-05-01'), 'with Registo still on its date')

await openWorkoutTab(page, 'Material')
await page.evaluate(() => window.scrollTo(0, 400))
assert(await scrolled() > 0, 'Material scrolls')
await section('Treino').click()
await page.waitForFunction(() => window.scrollY === 0)
assert(await current(tabs.getByRole('button', { name: 'Material' })), 'tapping Treino on Treino scrolls to the top and keeps the tab')

await section('Início').click()
await page.getByRole('button', { name: 'Treino livre' }).click()
await page.getByRole('button', { name: 'Voltar', exact: true }).click()
await tabs.waitFor()
assert(await current(tabs.getByRole('button', { name: 'Registo' })) && await dateTitle() === longDate.format(new Date(`${FIXED_TODAY}T12:00:00`)), 'starting a session from Início opens its focus view, and Voltar lands on Registo on today')

noErrors()
await browser.close()
