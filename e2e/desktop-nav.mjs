import { chromium } from 'playwright'
import { DEVICE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { addGymWhileServerUnreachable, appUrl, assert, createWorkoutPlan, FAILED_LOAD, homeTitle, homeTitleText, loadApp, longDate, noHorizontalScroll, offlineLine, openFresh, openPage, reloadApp, serverReachableAgain, SHOTS, REAL_CLOCK } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [FAILED_LOAD], today: REAL_CLOCK })
await page.emulateMedia({ reducedMotion: 'reduce' })
await page.route('**/api/feedback', (route) => route.fulfill({ json: { enabled: true } }))
await openFresh(page, URL)

const sections = page.getByRole('navigation', { name: 'Secções' })
const item = (name) => sections.getByRole('button', { name, exact: true })
const sidebar = page.locator('.side-bar')
const bottomBar = page.locator('.bottom-nav')
const tabRow = page.getByRole('navigation', { name: 'Treino' })
const fold = page.getByRole('button', { name: /a barra lateral$/ })
const brand = page.locator('.side-brand')
const pageTitle = () => page.locator('main:not([hidden]) h2').first().textContent()
const currentItems = () => sections.locator('[aria-current="page"]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
const width = async (locator) => (await locator.boundingBox()).width
const DESTINATIONS = [
  { name: 'Início', title: homeTitleText(new Date()), shows: page.getByRole('region', { name: 'Hoje' }) },
  { name: 'Registo', title: 'Registo', shows: page.locator('.date-title').first() },
  { name: 'Plano de treino', title: 'Plano de treino', shows: page.getByRole('heading', { name: 'Novo plano de treino' }) },
  { name: 'Material', title: 'Material', shows: page.getByRole('textbox', { name: 'Nome do novo local' }) },
]

await homeTitle(page).waitFor()
assert(await item('Início').getAttribute('aria-current') === 'page', 'at 1280 px a bare URL opens Início, current in the Secções sidebar')
for (const from of ['Início', 'Material']) {
  for (const { name, title, shows } of DESTINATIONS) {
    await item(from).click()
    await item(name).click()
    await shows.waitFor()
    assert(await pageTitle() === title, `from ${from}, ${name} opens its screen, titled ${title}`)
    assert((await currentItems()).join() === name, `and only ${name} is current`)
    assert(!(await bottomBar.isVisible()) && (await tabRow.count()) === 0, 'with no bottom bar and no Treino tab row')
  }
}

await loadApp(page, `${URL}#treino/2026-05-01`)
await item('Material').click()
await item('Início').click()
await item('Material').click()
await item('Registo').click()
assert(await page.locator('.date-title').first().textContent() === longDate.format(new Date(2026, 4, 1)) && page.url().endsWith('#treino/2026-05-01'), 'going to Início and back keeps Registo on its date')
await loadApp(page, URL)
await item('Plano de treino').click()
await item('Início').click()
await item('Registo').click()
assert(page.url().endsWith('#treino') && await page.locator('.date-title').first().textContent() === longDate.format(new Date()), 'a bare URL opens Registo on today')

await item('Plano de treino').click()
await createWorkoutPlan(page, { name: null, days: 3 })
await page.evaluate(() => window.scrollTo(0, 600))
await item('Plano de treino').click()
await page.waitForFunction(() => window.scrollY === 0)
assert(await item('Plano de treino').getAttribute('aria-current') === 'page', 'clicking the current item scrolls to the top')

const LINE = ['.side-fold', ...DESTINATIONS.map(({ name }) => `.side-item[aria-label="${name}"] svg`), '.side-foot .settings-toggle']
const centres = () => page.evaluate((selectors) => selectors.map((s) => {
  const r = document.querySelector(s).getBoundingClientRect()
  return [r.x + r.width / 2, r.y + r.height / 2]
}), LINE)
const sameLine = (a, b) => a.every(([x, y], i) => Math.abs(x - b[i][0]) <= 0.1 && Math.abs(y - b[i][1]) <= 0.1)
assert(await fold.getAttribute('aria-expanded') === 'true' && await fold.getAttribute('aria-label') === 'Recolher a barra lateral', 'at 1280 px the sidebar starts open, its fold button named Recolher a barra lateral')
assert(await width(sidebar) === 232 && await brand.isVisible(), 'it is 232 px wide and shows the logo')
const open = await centres()
assert(open.every(([x]) => Math.abs(x - 44) <= 0.1), 'the fold button, the four icons, and Definições sit on one vertical line')
assert(await page.locator('.side-foot').getByRole('button', { name: 'Definições' }).count() === 1 && await page.getByRole('button', { name: /Mudar para modo/ }).count() === 0, 'the sidebar shows Definições and no theme toggle')
await page.screenshot({ path: `${SHOTS}/desktop-nav-open.png` })
await fold.click()
assert(await fold.getAttribute('aria-expanded') === 'false' && await fold.getAttribute('aria-label') === 'Expandir a barra lateral', 'folded, the button is named Expandir a barra lateral')
assert(await width(sidebar) === 88 && !(await brand.isVisible()), 'the rail is 88 px wide and hides the logo')
assert(sameLine(await centres(), open), 'and nothing on the line moves')
assert((await sections.getByRole('button').allInnerTexts()).join() === 'Início,Registo,Plano,Material', 'the rail shows the short labels')
await page.screenshot({ path: `${SHOTS}/desktop-nav-folded.png` })
await fold.click()
assert(await width(sidebar) === 232 && sameLine(await centres(), open), 'unfolded, it is open again with the same line')

await item('Registo').click()
await page.getByRole('button', { name: 'Começar Upper' }).click()
const BENCH = 'Flat Barbell Bench Press'
const bench = page.getByRole('region', { name: 'Upper', exact: true }).getByRole('group', { name: BENCH })
await bench.getByLabel(`Repetições da série 1 de ${BENCH}`).fill('8')
await bench.getByRole('button', { name: `Série 1 de ${BENCH} feita` }).click()
await item('Material').click()
await addGymWhileServerUnreachable(page, 'Casa')
await item('Registo').click()
const floating = { 'the feedback button': page.getByRole('button', { name: 'Enviar feedback' }), 'the rest bar': page.getByRole('region', { name: 'Descanso' }), 'the sync line': offlineLine(page) }
for (const viewWidth of [900, 1280, 1440]) {
  await page.setViewportSize({ width: viewWidth, height: 900 })
  for (const folded of [false, true]) {
    if ((await fold.getAttribute('aria-expanded') === 'false') !== folded) await fold.click()
    const state = `${viewWidth} px, ${folded ? 'folded' : 'open'}`
    const edge = (await sidebar.boundingBox()).width
    assert(edge === (folded ? 88 : 232), `${state}: the sidebar is ${edge} px wide`)
    for (const [name, locator] of Object.entries(floating)) assert((await locator.boundingBox()).x >= edge, `${state}: ${name} sits beside the sidebar, not under it`)
    assert(await noHorizontalScroll(page, []), `${state}: nothing scrolls sideways`)
  }
}
await page.setViewportSize({ width: 1280, height: 900 })
const content = (1280 + (await sidebar.boundingBox()).width) / 2
const line = await offlineLine(page).boundingBox()
assert(Math.abs(line.x + line.width / 2 - content) <= 1, 'the sync line centres on the content area')
await serverReachableAgain(page)
await offlineLine(page).waitFor({ state: 'detached' })

if (await fold.getAttribute('aria-expanded') === 'false') await fold.click()
assert(await page.evaluate((key) => localStorage.getItem(key), DEVICE_ADDRESS.sidebar) === 'open', 'opening the sidebar stores open')
await fold.click()
assert(await page.evaluate((key) => localStorage.getItem(key), DEVICE_ADDRESS.sidebar) === 'folded', 'the fold is stored on this device')
await page.addInitScript(() => {
  document.addEventListener('readystatechange', () => {
    if (document.readyState === 'interactive') window.__sidebarBeforeApp = document.documentElement.dataset.sidebar ?? null
  })
  new MutationObserver((_, observer) => {
    const bar = document.querySelector('.side-bar')
    if (!bar) return
    window.__sidebarFirstFrame = bar.getBoundingClientRect().width
    observer.disconnect()
  }).observe(document, { childList: true, subtree: true })
})
await reloadApp(page)
assert(await page.evaluate(() => window.__sidebarBeforeApp) === 'folded', 'index.html sets the stored fold before the app script runs')
assert(await page.evaluate(() => window.__sidebarFirstFrame) === 88, 'the sidebar is a rail in its first frame')
assert(await width(sidebar) === 88 && await fold.getAttribute('aria-expanded') === 'false', 'and stays folded after the load')

const startsWith = async (viewWidth, stored) => {
  await page.evaluate(([key, value]) => (value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value)), [DEVICE_ADDRESS.sidebar, stored])
  await page.setViewportSize({ width: viewWidth, height: 900 })
  await reloadApp(page)
  return { first: await page.evaluate(() => window.__sidebarFirstFrame), expanded: await fold.getAttribute('aria-expanded') }
}
let start = await startsWith(1000, null)
assert(start.first === 88 && start.expanded === 'false', 'at 1000 px with no stored choice it starts folded')
start = await startsWith(1280, null)
assert(start.first === 232 && start.expanded === 'true', 'at 1280 px with no stored choice it starts open')
start = await startsWith(1000, 'sideways')
assert(start.first === 88 && start.expanded === 'false', 'a stored value it does not know counts as no choice')
start = await startsWith(1000, 'open')
assert(start.first === 232 && start.expanded === 'true', 'a stored open choice wins at 1000 px')

await item('Material').click()
await page.setViewportSize({ width: 899, height: 900 })
await bottomBar.waitFor()
assert(await tabRow.isVisible() && (await sidebar.count()) === 0 && await page.getByRole('heading', { name: 'Treino', level: 2, exact: true }).count() === 0, 'at 899 px the bottom bar and the tab row show with no big Treino title, and the sidebar does not')
assert(await tabRow.getByRole('button', { name: 'Material' }).getAttribute('aria-current') === 'page', 'on the same tab')
await page.setViewportSize({ width: 900, height: 900 })
await sidebar.waitFor()
assert(!(await bottomBar.isVisible()) && (await tabRow.count()) === 0 && await pageTitle() === 'Material', 'at 900 px the sidebar shows, and the bottom bar and the tab row do not')

noErrors()
await browser.close()
