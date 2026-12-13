import { chromium } from 'playwright'
import { readDiskStores } from '../server/diskStores.ts'
import { e2eEnv } from '../scripts/e2eEnv.ts'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { addGym, addGymWhileServerUnreachable, appUrl, assert, clickAndReload, confirmNext, conflictLine, createWorkoutPlan, earlierSessions, exportBackupFile, FAILED_LOAD, loadApp, noHorizontalScroll, offlineLine, openFresh, openPage, openWorkoutTab, planTabs, reloadApp, resetServer, seedV1Sessions, serverReachableAgain, SHOTS, STORE_REQUESTS, synced, EXERCISES_SCHEMA_VERSION, WORKOUT_SESSIONS_SCHEMA_VERSION } from './_driver.mjs'
const URL = await appUrl()
const DB = e2eEnv(process.env).workoutDb
if (!DB) throw new Error('set WORKOUT_DB to the test server database (npm run e2e does)')

const row = (name) => readDiskStores(DB).stores.find((store) => store.key === STORE_ADDRESS[name])
const gyms = () => JSON.parse(row('equipment').doc).gyms.map((g) => g.name).join('|')

const browser = await chromium.launch()
const devices = []
async function device({ mobile, expectErrors }) {
  const opened = await openPage(browser, { mobile, acceptDownloads: true, expectErrors, today: null })
  const { page } = opened
  devices.push(opened)
  return { context: page.context(), page, open: () => loadApp(page, URL + '#treino') }
}

const a = await device({ mobile: false, expectErrors: [FAILED_LOAD] })
await openFresh(a.page, URL + '#treino')
await openWorkoutTab(a.page, 'Plano de treino')
await createWorkoutPlan(a.page, { name: 'Força', days: 3 })
await synced(a.page)
assert(JSON.parse(row('workoutPlans').doc).plans[0].name === 'Força', `device A's workout plan is on disk (rev ${row('workoutPlans').rev})`)

const b = await device({ mobile: true, expectErrors: [FAILED_LOAD] })
await b.open()
await openWorkoutTab(b.page, 'Plano de treino')
assert((await planTabs(b.page)).includes('Força'), 'a fresh browser on the same server shows the plan')

await openWorkoutTab(b.page, 'Material')
await addGym(b.page, 'Casa', [])
await synced(b.page)
await openWorkoutTab(a.page, 'Material')
await addGym(a.page, 'Ginásio', [])
const conflict = conflictLine(a.page)
await conflict.waitFor()
assert(gyms() === 'Casa', 'the stale device does not overwrite the other device’s Local')
await a.page.screenshot({ path: `${SHOTS}/disk-store-conflict.png` })
await clickAndReload(a.page, conflict.getByRole('button', { name: 'Recarregar' }))
await openWorkoutTab(a.page, 'Material')
assert(await a.page.getByRole('list', { name: 'Material em Casa' }).count() === 1, 'Recarregar takes the server’s Local')
assert(await a.page.getByRole('alert').count() === 0, 'the conflict line is gone after Recarregar')

await b.context.setOffline(true)
await addGym(b.page, 'Rua', [])
await offlineLine(b.page).waitFor()
await b.page.screenshot({ path: `${SHOTS}/disk-store-offline-390.png` })
assert(await noHorizontalScroll(b.page, []), 'the offline line fits a 390 px phone')
assert(gyms() === 'Casa', 'offline, the server still holds one Local')
await b.context.setOffline(false)
await offlineLine(b.page).waitFor({ state: 'detached' })
assert(gyms() === 'Casa|Rua', 'back online, the offline change reaches the server')

await addGymWhileServerUnreachable(b.page, 'Parque')
await serverReachableAgain(b.page)
await offlineLine(b.page).waitFor({ state: 'detached', timeout: 3000 })
assert(gyms() === 'Casa|Rua|Parque', 'coming back into view sends a change the server missed, before the retry timer')

await resetServer(a.page, URL)
const empty = await device({ mobile: false, expectErrors: [] })
let emptyPuts = 0
await empty.page.route(STORE_REQUESTS, (route) => {
  if (route.request().method() === 'PUT') emptyPuts++
  return route.continue()
})
await empty.open()
await synced(empty.page)
await reloadApp(empty.page)
assert(emptyPuts === 0 && row('workoutPlans') === undefined, `an empty browser on an empty server does not upload its empty stores, before or at its next start (got ${emptyPuts} PUTs)`)
const old = await device({ mobile: false, expectErrors: [] })
await seedV1Sessions(old.page)
const oldExercises = `{"version":${EXERCISES_SCHEMA_VERSION},"exercises":[{"id":"x1","name":"Supino"}]}`
await old.page.addInitScript(([key, doc]) => localStorage.getItem(key) ?? localStorage.setItem(key, doc), [STORE_ADDRESS.exercises, oldExercises])
await old.open()
await openWorkoutTab(old.page, 'Registo')
assert(await earlierSessions(old.page).count() === 1, 'a browser holding a version 1 sessions doc opens it')
await synced(old.page)
const uploaded = JSON.parse(row('workoutSessions').doc)
assert(uploaded.version === WORKOUT_SESSIONS_SCHEMA_VERSION && uploaded.sessions[0].id === 'ws-old', 'the browser’s sessions reach an empty server, saved at the current version')
assert(row('exercises')?.doc === oldExercises, 'a store from before the server that the app never saves reaches an empty server as it was')

const { download } = await exportBackupFile(old.page, old.page)
const file = `${SHOTS}/disk-store-backup.json`
await download.saveAs(file)
const restorer = await device({ mobile: false, expectErrors: [] })
await openFresh(restorer.page, URL + '#treino')
await restorer.page.getByLabel('Ficheiro de dados').setInputFiles(file)
confirmNext(restorer.page, 'Substituir tudo?\n\nVais perder o que tens agora: 0 planos de treino, 0 treinos, 0 locais de treino.\nFicas com o que está no ficheiro: 0 planos de treino, 1 treino, 0 locais de treino.', { accept: true })
await clickAndReload(restorer.page, restorer.page.getByRole('button', { name: 'Substituir tudo' }))
await synced(restorer.page)
const afterImport = await device({ mobile: false, expectErrors: [] })
await afterImport.open()
await openWorkoutTab(afterImport.page, 'Registo')
assert(await earlierSessions(afterImport.page).count() === 1, 'a backup replaced in one browser reaches the server: a fresh browser opens with its sessions')

for (const d of devices) d.noErrors()
await browser.close()
