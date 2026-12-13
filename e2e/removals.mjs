import { chromium } from 'playwright'
import { appUrl, assert, confirmNext, createWorkoutPlan, mondayWeeksAgo, openFresh, openPage, openWorkoutTab, putSessions, putStore, readStored, reloadApp, SHOTS, workoutDay } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: null })
await openFresh(page, URL + '#treino')

const BENCH = 'Flat Barbell Bench Press'
const OHP = 'Standing Overhead Barbell Press'
const RAISES = 'Dumbbell Lateral Raises'
const names = (day) => day.locator('.planned-name').allTextContents()

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { days: 3, name: null })
const created = await readStored(page)
const idOf = (name) => created.exercises.exercises.find((e) => e.name === name).id
const [bench, raises] = [BENCH, RAISES].map(idOf)
const backdated = structuredClone(created.workoutPlans)
for (const r of backdated.plans[0].blocks[0].runs) if (r.exerciseId === raises) r.since = mondayWeeksAgo(4)
await putStore(page, URL, 'workoutPlans', backdated)
await putSessions(page, URL, [4, 3, 2, 1].map((n) => ({ id: `w${n}`, date: mondayWeeksAgo(n), workoutDayId: null, exercises: [{ exerciseId: raises, sets: [{ done: true, kg: 10, reps: 12, rir: 2 }] }] })))
await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')

const upper = await workoutDay(page, 'Upper')
const before = await names(upper)
confirmNext(page, `Remover “${RAISES}” de Upper? Perdes a contagem de 4 semanas feitas até trocar.`, { accept: false })
await upper.getByRole('button', { name: `Remover ${RAISES} de Upper` }).click()
assert(JSON.stringify(await names(upper)) === JSON.stringify(before), 'removing a planned Exercise with weeks done asks first, and cancelling keeps it')
await upper.getByRole('button', { name: 'Remover Cable Crunches de Upper' }).click()
assert(!(await names(upper)).includes('Cable Crunches'), 'a planned Exercise with no weeks done goes on one tap')

await openWorkoutTab(page, 'Registo')
await page.getByRole('button', { name: 'Começar Upper' }).click()
const session = page.getByRole('region', { name: 'Upper', exact: true })
const lift = (name) => session.getByRole('group', { name, exact: true })
await lift(BENCH).getByLabel(`Kg da série 1 de ${BENCH}`).fill('60')
await lift(BENCH).getByLabel(`Repetições da série 1 de ${BENCH}`).fill('8')
await lift(BENCH).getByRole('button', { name: `Série 1 de ${BENCH} feita` }).click()
confirmNext(page, `Remover “${BENCH}”? Perdes 1 série registada.`, { accept: false })
await lift(BENCH).getByRole('button', { name: `Remover ${BENCH}` }).click()
assert(await lift(BENCH).locator('.set-row').count() === 3, 'removing an Exercise with logged sets asks first, naming them, and cancelling keeps every set')
await lift(BENCH).getByRole('button', { name: `Remover série 3 de ${BENCH}` }).click()
assert(await lift(BENCH).locator('.set-row').count() === 2, 'an empty set goes on one tap')
await lift(OHP).getByRole('button', { name: `Remover ${OHP}` }).click()
assert(await lift(OHP).count() === 0, 'an Exercise with nothing logged goes on one tap')
confirmNext(page, `Remover a série 1 de “${BENCH}” (60 kg × 8, feita)?`, { accept: false })
await lift(BENCH).getByRole('button', { name: `Remover série 1 de ${BENCH}` }).click()
assert(await lift(BENCH).locator('.set-row').count() === 2, 'removing a done set asks first, naming its kg and reps')
await session.screenshot({ path: `${SHOTS}/removals-session.png` })
confirmNext(page, `Remover “${BENCH}”? Perdes 1 série registada.`, { accept: true })
await lift(BENCH).getByRole('button', { name: `Remover ${BENCH}` }).click()
assert(await lift(BENCH).count() === 0, 'accepting removes it')
await reloadApp(page)
const today = (await readStored(page)).workoutSessions.sessions.find((s) => s.workoutDayId !== null)
assert(!today.exercises.some((e) => e.exerciseId === bench), 'and the stored session no longer has it')

noErrors()
await browser.close()
