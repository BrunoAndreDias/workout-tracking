import { chromium } from 'playwright'
import { appUrl, assert, createWorkoutPlan, loadApp, mondayWeeksAgo, noHorizontalScroll, openFresh, openPage, openWorkoutTab, putSessions, putStore, readStored, reloadApp, SHOTS } from './_driver.mjs'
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
const lightWeekLine = today.locator('h3 + p')
assert(await lightWeekLine.count() === 0, 'and, in week 1 of 12, no light week')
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

const { workoutPlans, exercises } = await readStored(page)
const plan = workoutPlans.plans[0]
const [upper] = plan.blocks[0].days
const bench = exercises.exercises.find((e) => e.name === 'Flat Barbell Bench Press').id
const benchDone = { exerciseId: bench, sets: [{ done: true, kg: 60, reps: 7, rir: 2 }], target: { kg: 60, reps: 7, rir: 2 } }
const trainedFor = async (weeks) => {
  await putStore(page, URL, 'workoutPlans', { ...workoutPlans, plans: [{ ...plan, start: { ...plan.start, since: mondayWeeksAgo(weeks) } }] })
  await putSessions(page, URL, Array.from({ length: weeks }, (_, i) => ({ id: `w${i}`, date: mondayWeeksAgo(weeks - i), workoutDayId: upper.id, exercises: [benchDone] })))
  await loadApp(page, URL)
  await today.waitFor()
}
const blockLine = async () => {
  await openWorkoutTab(page, 'Registo')
  const line = await page.locator('.block-line').textContent()
  await goHome()
  return line
}

await trainedFor(4)
assert(await today.getByRole('heading').textContent() === 'Próximo: Lower' && await lightWeekLine.textContent() === 'Semana 5 de 12 · próxima semana leve', `in week 5 of a block light every 6th week, Hoje says the next week is light (got ${await lightWeekLine.textContent()})`)
await page.screenshot({ path: `${SHOTS}/home-light-week-next.png`, fullPage: true })
assert(await blockLine() === 'Bloco A · semana 5 de 12 · próxima semana leve', 'and so does Registo’s block line')

await trainedFor(5)
assert(await lightWeekLine.textContent() === 'Semana leve', `in week 6, Hoje says it is a light week (got ${await lightWeekLine.textContent()})`)
await page.screenshot({ path: `${SHOTS}/home-light-week.png`, fullPage: true })
assert(await blockLine() === 'Bloco A · semana 6 de 12 · semana leve', 'and so does Registo’s block line')
await today.getByRole('button', { name: 'Abrir o registo' }).click()
await page.getByRole('button', { name: 'Upper', exact: true }).click()
const session = page.getByRole('region', { name: 'Upper', exact: true })
const benchRow = session.getByRole('group', { name: 'Flat Barbell Bench Press' })
assert(await session.getByLabel(/^Kg da série \d+ de Flat Barbell Bench Press$/).count() === 2, 'a session started in the light week starts the bench press’s planned 3 sets as 2')
assert((await benchRow.locator('.lift-target').textContent()).startsWith('Plano 3 × 6–8 · alvo RIR 4'), `its plan line keeps the 3 and names the light target, RIR 2 + 2 (got ${await benchRow.locator('.lift-target').textContent()})`)
assert((await benchRow.locator('.lift-note').textContent()).endsWith('Semana leve: alvo RIR 4. Faz 6 com 60 kg.'), `and its reason names the light week (got ${await benchRow.locator('.lift-note').textContent()})`)

noErrors()
await browser.close()
