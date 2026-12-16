import { chromium } from 'playwright'
import { appUrl, assert, createWorkoutPlan, noHorizontalScroll, openFresh, openPage, openWorkoutTab, reloadApp, SHOTS } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, expectErrors: [], today: null })
await openFresh(page, URL)

const sections = page.getByRole('navigation', { name: 'Secções' })
const goHome = async () => {
  await sections.getByRole('button', { name: 'Início', exact: true }).click()
  await page.getByRole('heading', { name: 'Olá' }).waitFor()
}
const today = page.getByRole('region', { name: 'Hoje' })
const figure = (term) => page.getByRole('term').filter({ hasText: term }).locator('xpath=following-sibling::dd')
const planLink = page.getByRole('button', { name: /^Plano ativo/ })

await today.waitFor()
assert(await today.getByRole('heading').textContent() === 'Sem treino registado', 'with no plan and no session, Hoje has no workout')
assert(await figure('Esta semana').textContent() === '0 treinos', 'Esta semana counts no session')
assert(await figure('Último treino').textContent() === '—', 'Último treino is a dash')
assert(await planLink.count() === 0, 'with no active plan there is no Plano ativo')
assert(await noHorizontalScroll(page, []), 'Início has no horizontal scroll at 390 px')

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await goHome()
assert(await today.getByRole('heading').textContent() === 'Próximo: Upper', 'with an active plan Hoje names its next Workout Day')
assert(await planLink.textContent() === 'Plano ativoForça', 'Plano ativo names the plan')
await page.screenshot({ path: `${SHOTS}/home-plan.png`, fullPage: true })

await planLink.click()
await page.getByRole('region', { name: 'Blocos' }).waitFor()
assert(await page.getByRole('navigation', { name: 'Treino' }).getByRole('button', { name: 'Plano de treino' }).getAttribute('aria-current') === 'page', 'Plano ativo opens Treino on Plano de treino')

await goHome()
await today.getByRole('button', { name: 'Abrir o registo' }).click()
await page.getByRole('button', { name: 'Começar Upper' }).click()
await page.getByRole('region', { name: 'Upper', exact: true }).waitFor()
await goHome()
assert(await today.getByRole('heading').textContent() === 'Treino registado', 'a session today reads Treino registado')
assert(await figure('Esta semana').textContent() === '1 treino', 'Esta semana counts it')
const day = new Intl.DateTimeFormat('pt-PT', { day: 'numeric' }).format(new Date())
assert((await figure('Último treino').textContent())?.startsWith(`Upper${day} `), 'Último treino is the Upper session of today')

await reloadApp(page)
assert(await today.getByRole('heading').textContent() === 'Treino registado', 'a reload on #inicio opens Início with the same figures')
await page.screenshot({ path: `${SHOTS}/home-logged.png`, fullPage: true })

noErrors()
await browser.close()
