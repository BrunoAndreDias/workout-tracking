import { chromium } from 'playwright'
import { appUrl, assert, createWorkoutPlan, loadApp, mondayWeeksAgo, dayPick, dayPicks, leaveFocus, noHorizontalScroll, openFresh, openPage, openWorkoutTab, putSessions, putStore, readStored, reloadApp, SHOTS, startDay, todayIso } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, expectErrors: [], today: null })
await openFresh(page, URL)

const sections = page.getByRole('navigation', { name: 'Secções' })
const goHome = async () => {
  await leaveFocus(page)
  await sections.getByRole('button', { name: 'Início', exact: true }).click()
  await page.getByRole('heading', { name: 'Olá' }).waitFor()
}
const today = page.getByRole('region', { name: 'Hoje' })
const figure = (term) => page.getByRole('term').filter({ hasText: term }).locator('xpath=following-sibling::dd')
const planLink = page.getByRole('button', { name: /^Plano ativo/ })

await today.waitFor()
assert(await today.getByRole('heading').textContent() === 'Sem treino registado', 'with no plan and no session, Hoje has no workout')
assert(await figure('Esta semana').textContent() === '0 treinos', 'Esta semana counts no session')
assert(await page.getByRole('term').filter({ hasText: 'Último treino' }).count() === 0, 'there is no Último treino tile')
assert(await today.getByText('Ainda não tens plano de treino', { exact: false }).count() === 1 && await today.getByRole('button', { name: 'Treino livre' }).count() === 1, 'with no plan Hoje says so and offers Treino livre')
assert(await planLink.count() === 0, 'with no active plan there is no Plano ativo')
assert(await noHorizontalScroll(page, []), 'Início has no horizontal scroll at 390 px')

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await goHome()
const todayStart = today.getByRole('button', { name: /^Começar / })
const homeLine = today.locator('.block-line')
assert(await today.locator('.session-title').count() === 0 && await todayStart.textContent() === 'Começar Upper', 'with an active plan Hoje is the picker with no visible title, the first day selected')
assert((await dayPicks(page)).join('|') === 'Upper ainda não|Lower ainda não|Full body ainda não', 'every day of the block is a button, none trained yet')
assert(await homeLine.textContent() === 'Bloco A · semana 1 de 12', 'Hoje keeps the block line, in week 1 of 12 with no light week')
assert(await today.getByRole('button', { name: 'Upper ainda não' }).getAttribute('aria-pressed') === 'true', 'and the selected day is pressed')
assert(await today.locator('.start-row').count() === 3 && (await today.locator('.start-more').textContent()).startsWith('+ 5 exercícios · 24 séries no total'), `the preview shows the first 3 Exercises and the rest on one line (got ${await today.locator('.start-row').count()} rows, ${await today.locator('.start-more').textContent()})`)
await today.getByRole('button', { name: 'Lower ainda não' }).click()
assert(await todayStart.textContent() === 'Começar Lower', 'tapping another day selects it and the button follows')
await today.getByRole('button', { name: 'Upper ainda não' }).click()
assert(await planLink.textContent() === 'Plano ativoForça', 'Plano ativo names the plan')
await page.screenshot({ path: `${SHOTS}/home-plan.png`, fullPage: true })

await planLink.click()
await page.getByRole('region', { name: 'Blocos' }).waitFor()
assert(await page.getByRole('navigation', { name: 'Treino' }).getByRole('button', { name: 'Plano de treino' }).getAttribute('aria-current') === 'page', 'Plano ativo opens Treino on Plano de treino')

await goHome()
await todayStart.click()
await page.getByRole('region', { name: 'Upper', exact: true }).waitFor()
const [startedId] = (await readStored(page)).workoutSessions.sessions.map((s) => s.id)
assert(page.url().endsWith(`#treino/${todayIso()}/${startedId}`), 'one tap on Começar opens the focus view of the new session, in the hash of today')
assert((await readStored(page)).workoutSessions.sessions.length === 1, 'and stores that one session')
assert((await sections.count()) === 0 && (await page.getByRole('navigation', { name: 'Treino' }).count()) === 0 && (await page.getByRole('region', { name: 'Data do treino' }).count()) === 0, 'the focus view has no Secções bar, no Treino tabs and no date stepper')
await page.getByRole('button', { name: 'Voltar', exact: true }).click()
await page.getByRole('region', { name: 'Data do treino' }).waitFor()
assert(page.url().endsWith(`#treino/${todayIso()}`) && (await page.getByRole('region', { name: 'Upper', exact: true }).getByRole('button', { name: 'Continuar o treino' }).count()) === 1, 'Voltar returns to Registo on that date, where the session is a card')
await goHome()
const carryOn = today.getByRole('button', { name: 'Continuar o treino' })
assert(await today.getByRole('heading').textContent() === 'Upper' && await carryOn.count() === 1 && await today.getByRole('button', { name: /^Começar / }).count() === 0, 'back on Início, the unfinished session reads Continuar o treino instead of the picker')
assert((await today.textContent()).includes('0/') && (await today.textContent()).includes('séries feitas') && await today.locator('progress').count() === 1 && (await today.textContent()).includes('A seguir:'), 'with its done and total sets, a progress bar and the next Exercise')
assert(await figure('Esta semana').textContent() === '1 treino', 'Esta semana counts it')
await page.screenshot({ path: `${SHOTS}/home-in-progress.png`, fullPage: true })
await reloadApp(page)
assert(await carryOn.count() === 1, 'a reload on #inicio keeps Continuar o treino')
await carryOn.click()
await page.getByRole('region', { name: 'Upper', exact: true }).waitFor()
await goHome()

const finish = async () => {
  const { workoutSessions } = await readStored(page)
  const sessions = workoutSessions.sessions.map((session) => ({ ...session, exercises: session.exercises.map((e) => ({ ...e, sets: e.sets.map((set) => ({ ...set, done: true, kg: set.kg ?? 10, reps: set.reps ?? 8 })) })) }))
  await putSessions(page, URL, sessions)
  await loadApp(page, `${URL}#inicio`)
  await today.waitFor()
}
await finish()
assert(await today.getByRole('heading').textContent() === 'Outro treino' && await carryOn.count() === 0 && await todayStart.count() === 1, 'once every set is done the picker returns, under Outro treino')
assert((await dayPicks(page))[0] === 'Upper hoje' && await todayStart.textContent() === 'Começar Lower', 'with Upper trained today and Lower, longest without a session, selected')
await page.screenshot({ path: `${SHOTS}/home-logged.png`, fullPage: true })

const inView = (name) => page.getByRole('region', { name, exact: true }).evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight && r.bottom > 0 })
await todayStart.click()
await page.getByRole('region', { name: 'Lower', exact: true }).waitFor()
assert(await inView('Lower') && (await page.getByRole('region', { name: 'Upper', exact: true }).count()) === 0, 'a second session started from Início under Outro treino opens its own focus view, not the finished Upper card')
await goHome()
await carryOn.click()
await page.getByRole('region', { name: 'Lower', exact: true }).waitFor()
assert(await inView('Lower') && (await page.getByRole('region', { name: 'Upper', exact: true }).count()) === 0, 'Continuar o treino opens the second session of the day')
await goHome()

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
assert(await todayStart.textContent() === 'Começar Lower' && await homeLine.textContent() === 'Bloco A · semana 5 de 12 · próxima semana leve', `in week 5 of a block light every 6th week, Hoje says the next week is light (got ${await homeLine.textContent()})`)
await page.screenshot({ path: `${SHOTS}/home-light-week-next.png`, fullPage: true })
assert(await blockLine() === 'Bloco A · semana 5 de 12 · próxima semana leve', 'and so does Registo’s block line')

await trainedFor(5)
assert(await homeLine.textContent() === 'Bloco A · semana 6 de 12 · semana leve', `in week 6, Hoje says it is a light week (got ${await homeLine.textContent()})`)
await dayPick(page, 'Upper').click()
const benchPreview = (await today.locator('.start-row', { hasText: 'Flat Barbell Bench Press' }).textContent()) ?? ''
assert(benchPreview.includes('2 × 6–8') && benchPreview.includes('60 kg × 6') && benchPreview.includes('−1 rep'), `the preview of the light week shows the bench press’s 2 sets, its light target and the change since last time (got ${benchPreview})`)
await page.screenshot({ path: `${SHOTS}/home-light-week.png`, fullPage: true })
assert(await blockLine() === 'Bloco A · semana 6 de 12 · semana leve', 'and so does Registo’s block line')
await startDay(page, 'Upper')
const session = page.getByRole('region', { name: 'Upper', exact: true })
const benchRow = session.getByRole('group', { name: 'Flat Barbell Bench Press' })
assert(await session.getByLabel(/^Kg da série \d+ de Flat Barbell Bench Press$/).count() === 2, 'a session started in the light week starts the bench press’s planned 3 sets as 2')
assert((await benchRow.locator('.lift-target').textContent()).endsWith('alvo 6–8 · RIR 4'), `its quiet line names the light target, RIR 2 + 2 (got ${await benchRow.locator('.lift-target').textContent()})`)
assert((await benchRow.locator('.lift-change').textContent()) === 'Semana leve: alvo RIR 4', `and its reason names the light week (got ${await benchRow.locator('.lift-note').textContent()})`)

noErrors()
await browser.close()
