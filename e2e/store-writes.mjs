import { chromium } from 'playwright'
import { appUrl, assert, confirmNext, createWorkoutPlan, openFresh, openPage, openWorkoutTab, planTabs, readStored, reloadApp } from './_driver.mjs'
const URL = appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser)
await openFresh(page, URL)

await openWorkoutTab(page, 'Plano de treino')
await reloadApp(page)
assert(Object.values(await readStored(page)).every((doc) => doc === null), 'a fresh browser writes no Store as the app opens, twice')

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
assert((await readStored(page)).workoutPlans?.plans.length === 1, 'creating a Workout Plan writes the Workout Plans')
const DELETE_PLAN = 'Eliminar o plano de treino “Força”? Os treinos registados ficam.'
confirmNext(page, DELETE_PLAN, { accept: false })
await page.getByRole('button', { name: 'Eliminar', exact: true }).click()
assert((await planTabs(page)).includes('Força') && (await readStored(page)).workoutPlans.plans.length === 1, 'Cancelar on the confirm keeps the Workout Plan')
confirmNext(page, DELETE_PLAN)
await page.getByRole('button', { name: 'Eliminar', exact: true }).click()
await page.getByRole('heading', { name: 'Novo plano de treino' }).waitFor()
const { workoutPlans, workoutSessions, equipment } = await readStored(page)
assert(JSON.stringify(workoutPlans) === JSON.stringify({ version: 6, plans: [], activePlanId: null }), 'deleting the only Workout Plan writes the empty plans, though they equal the default')
assert(workoutSessions === null && equipment === null, 'the Stores the user did not change stay unwritten')
await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
assert(!(await planTabs(page)).includes('Força'), 'after a reload the deleted plan stays gone')

await createWorkoutPlan(page, { name: 'Força', days: 3 })
await openWorkoutTab(page, 'Registo')
const start = page.locator('.day-start button').first()
const day = (await start.textContent()).replace(/^Começar /, '')
await start.click()
const session = page.getByRole('region', { name: day, exact: true })
const deleteSession = session.getByRole('button', { name: 'Eliminar treino' })
const storedSessions = async () => (await readStored(page)).workoutSessions?.sessions.length ?? 0
assert(await storedSessions() === 1, `starting ${day} writes its session`)
const DELETE_SESSION = `Eliminar o treino “${day}”?`
confirmNext(page, DELETE_SESSION, { accept: false })
await deleteSession.click()
assert(await session.count() === 1 && await storedSessions() === 1, 'Cancelar on the confirm keeps the session')
confirmNext(page, DELETE_SESSION)
await deleteSession.click()
await session.waitFor({ state: 'detached' })
assert(await storedSessions() === 0, 'Eliminar treino deletes the session once confirmed')

noErrors()
await browser.close()
