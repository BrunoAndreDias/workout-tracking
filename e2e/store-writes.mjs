import { chromium } from 'playwright'
import { appUrl, assert, createWorkoutPlan, openFresh, openPage, openWorkoutTab, planTabs, readStored, reloadApp } from './_driver.mjs'
const URL = appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser)
page.on('dialog', (d) => d.accept())
await openFresh(page, URL)

await openWorkoutTab(page, 'Plano de treino')
await reloadApp(page)
assert(Object.values(await readStored(page)).every((doc) => doc === null), 'a fresh browser writes no Store as the app opens, twice')

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
assert((await readStored(page)).workoutPlans?.plans.length === 1, 'creating a Workout Plan writes the Workout Plans')
await page.getByRole('button', { name: 'Eliminar', exact: true }).click()
await page.getByRole('heading', { name: 'Novo plano de treino' }).waitFor()
const { workoutPlans, workoutSessions, equipment } = await readStored(page)
assert(JSON.stringify(workoutPlans) === JSON.stringify({ version: 5, plans: [], activePlanId: null }), 'deleting the only Workout Plan writes the empty plans, though they equal the default')
assert(workoutSessions === null && equipment === null, 'the Stores the user did not change stay unwritten')
await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
assert(!(await planTabs(page)).includes('Força'), 'after a reload the deleted plan stays gone')

noErrors()
await browser.close()
