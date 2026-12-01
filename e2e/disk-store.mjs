import { DatabaseSync } from 'node:sqlite'
import { chromium } from 'playwright'
import { STORE_KEY } from '../src/domain/storeKeys.ts'
import { addGym, addGymWhileServerUnreachable, appUrl, assert, clickAndReload, createWorkoutPlan, FAILED_LOAD, loadApp, noHorizontalScroll, offlineLine, openFresh, openPage, openWorkoutTab, planTabs, reloadApp, resetServer, serverReachableAgain, SHOTS, synced } from './_driver.mjs'
const URL = appUrl()
const DB = process.env.WORKOUT_DB
if (!DB) throw new Error('set WORKOUT_DB to the test server database (npm run e2e does)')

const row = (name) => new DatabaseSync(DB, { readOnly: true }).prepare('SELECT doc, rev FROM stores WHERE key = ?').get(STORE_KEY[name])
const gyms = () => JSON.parse(row('equipment').doc).gyms.map((g) => g.name).join('|')

const browser = await chromium.launch()
const devices = []
/** A new browser profile: its own localStorage, the same server. The browser itself logs each refused request (409, offline). */
async function device({ mobile = false, expectErrors } = {}) {
  const opened = await openPage(browser, { mobile, acceptDownloads: true, expectErrors })
  const { page } = opened
  devices.push(opened)
  page.on('dialog', (d) => d.accept())
  return { context: page.context(), page, open: () => loadApp(page, URL + '#treino') }
}

const a = await device({ expectErrors: [FAILED_LOAD] })
await openFresh(a.page, URL + '#treino')
await openWorkoutTab(a.page, 'Plano de treino')
await createWorkoutPlan(a.page, { name: 'Força' })
await synced(a.page)
assert(JSON.parse(row('workoutPlans').doc).plans[0].name === 'Força', `device A's workout plan is on disk (rev ${row('workoutPlans').rev})`)

const b = await device({ mobile: true, expectErrors: [FAILED_LOAD] })
await b.open()
await openWorkoutTab(b.page, 'Plano de treino')
assert((await planTabs(b.page)).includes('Força'), 'a fresh browser on the same server shows the plan')

await openWorkoutTab(b.page, 'Material')
await addGym(b.page, 'Casa')
await synced(b.page)
await openWorkoutTab(a.page, 'Material')
await addGym(a.page, 'Ginásio')
const conflict = a.page.getByRole('alert').filter({ hasText: 'Os dados mudaram noutro dispositivo.' })
await conflict.waitFor()
assert(gyms() === 'Casa', 'the stale device does not overwrite the other device’s Local')
await a.page.screenshot({ path: `${SHOTS}/disk-store-conflict.png` })
await clickAndReload(a.page, conflict.getByRole('button', { name: 'Recarregar' }))
await openWorkoutTab(a.page, 'Material')
assert(await a.page.getByRole('list', { name: 'Material em Casa' }).count() === 1, 'Recarregar takes the server’s Local')
assert(await a.page.getByRole('alert').count() === 0, 'the conflict line is gone after Recarregar')

await b.context.setOffline(true)
await addGym(b.page, 'Rua')
await offlineLine(b.page).waitFor()
await b.page.screenshot({ path: `${SHOTS}/disk-store-offline-390.png` })
assert(await noHorizontalScroll(b.page), 'the offline line fits a 390 px phone')
assert(gyms() === 'Casa', 'offline, the server still holds one Local')
await b.context.setOffline(false)
await offlineLine(b.page).waitFor({ state: 'detached' })
assert(gyms() === 'Casa|Rua', 'back online, the offline change reaches the server')

await addGymWhileServerUnreachable(b.page, 'Parque')
await serverReachableAgain(b.page)
await offlineLine(b.page).waitFor({ state: 'detached', timeout: 3000 })
assert(gyms() === 'Casa|Rua|Parque', 'coming back into view sends a change the server missed, before the retry timer')

await resetServer(a.page, URL)
const empty = await device()
let emptyPuts = 0
await empty.page.route('**/api/stores/**', (route) => {
  if (route.request().method() === 'PUT') emptyPuts++
  return route.continue()
})
await empty.open()
await synced(empty.page)
await reloadApp(empty.page)
assert(emptyPuts === 0 && row('workoutPlans') === undefined, `an empty browser on an empty server does not upload its empty stores, before or at its next start (got ${emptyPuts} PUTs)`)
const old = await device()
const v1Plans = { version: 1, plans: [{ id: 'wp1', name: 'Plano antigo', days: ['wd1', 'wd2', 'wd3'].map((id) => ({ id, name: id, exercises: [{ exerciseId: 'x1', sets: 3, reps: { min: 8, max: 12 } }] })) }], activePlanId: 'wp1' }
const oldExercises = '{"version":1,"exercises":[{"id":"x1","name":"Supino"}]}'
await old.page.addInitScript((docs) => docs.forEach(([key, doc]) => localStorage.getItem(key) ?? localStorage.setItem(key, doc)), [[STORE_KEY.workoutPlans, JSON.stringify(v1Plans)], [STORE_KEY.exercises, oldExercises]])
await old.open()
await openWorkoutTab(old.page, 'Plano de treino')
assert((await planTabs(old.page)).includes('Plano antigo'), 'a browser holding a version 1 workout plans doc opens it')
await synced(old.page)
const uploaded = JSON.parse(row('workoutPlans').doc)
assert(uploaded.version === 4 && uploaded.plans[0].name === 'Plano antigo', 'the browser’s plans reach an empty server, saved as version 4')
assert(row('exercises')?.doc === oldExercises, 'a store from before the server that the app never saves reaches an empty server as it was')

const [download] = await Promise.all([old.page.waitForEvent('download'), old.page.getByRole('button', { name: 'Exportar dados' }).click()])
const file = `${SHOTS}/disk-store-backup.json`
await download.saveAs(file)
const restorer = await device()
await openFresh(restorer.page, URL + '#treino')
await restorer.page.getByLabel('Ficheiro de dados').setInputFiles(file)
await clickAndReload(restorer.page, restorer.page.getByRole('button', { name: 'Substituir tudo' }))
await synced(restorer.page)
const afterImport = await device()
await afterImport.open()
await openWorkoutTab(afterImport.page, 'Plano de treino')
assert((await planTabs(afterImport.page)).includes('Plano antigo'), 'a backup replaced in one browser reaches the server: a fresh browser opens on Plano antigo')

for (const d of devices) d.noErrors()
await browser.close()
