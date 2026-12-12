import { chromium } from 'playwright'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { addGym, allowWrites, appUrl, assert, earlierSessions, loadApp, noHorizontalScroll, openFresh, openPage, openWorkoutTab, readStored, refuseWrites, refuseWritesOnNextLoad, reloadApp, seedV1Sessions, SHOTS, storageFullLine, synced, V1_SESSIONS, EXERCISES_SCHEMA_VERSION, WORKOUT_SESSIONS_SCHEMA_VERSION } from './_driver.mjs'
const URL = await appUrl()

const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, expectErrors: [], today: null })
await openFresh(page, URL + '#treino')
await openWorkoutTab(page, 'Material')

await refuseWrites(page, { prefixes: [STORE_ADDRESS.equipment], keys: [], times: null, thenKeys: [] })
await addGym(page, 'Casa', [])
const full = storageFullLine(page)
await full.waitFor()
assert(((await readStored(page)).equipment?.gyms ?? []).length === 0, 'the Local could not be saved')
await page.screenshot({ path: `${SHOTS}/storage-full-390.png` })
assert(await noHorizontalScroll(page, []), 'the line fits a 390 px phone')

await allowWrites(page)
await addGym(page, 'Ginásio', [])
await full.waitFor({ state: 'detached' })
await synced(page)
assert((await readStored(page)).equipment.gyms.map((g) => g.name).join() === 'Casa,Ginásio', 'the next save that succeeds keeps both Locais and clears the line')

await refuseWrites(page, { keys: [DEVICE_ADDRESS.theme], prefixes: [], times: null, thenKeys: [] })
await page.getByRole('button', { name: 'Mudar para modo escuro' }).click()
await full.waitFor()
assert(await full.count() === 1, 'a theme the storage refuses shows the storage-full line')
await allowWrites(page)
await page.getByRole('button', { name: 'Mudar para modo floresta' }).click()
await full.waitFor({ state: 'detached' })
assert(await page.evaluate((key) => localStorage.getItem(key), DEVICE_ADDRESS.theme) === 'floresta', 'the next theme saved clears the line')

const migrated = await openPage(browser, { mobile: false, expectErrors: [], today: null })
const old = migrated.page
await seedV1Sessions(old)
await old.addInitScript(([key, doc]) => localStorage.getItem(key) ?? localStorage.setItem(key, doc), [STORE_ADDRESS.exercises, JSON.stringify({ version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'x1', name: 'Supino' }] })])
await refuseWritesOnNextLoad(old, { prefixes: [`${STORE_ADDRESS.workoutSessions}:migrated:`], keys: [], times: null, thenKeys: [] })
await loadApp(old, URL + '#treino')
await storageFullLine(old).waitFor()
await openWorkoutTab(old, 'Registo')
assert(await earlierSessions(old).count() === 1, 'version 1 sessions whose copy the storage refuses still open')
const keys = () => old.evaluate(() => Object.keys(localStorage))
assert(await old.evaluate((key) => localStorage.getItem(key), STORE_ADDRESS.workoutSessions) === V1_SESSIONS, 'the version 1 text stays in place while its copy cannot be kept')
assert(!(await keys()).some((k) => k.includes(':migrated:')), 'no copy was kept')
await reloadApp(old)
await synced(old)
assert((await keys()).some((k) => k.startsWith(`${STORE_ADDRESS.workoutSessions}:migrated:`)), 'a start with room keeps the copy')
assert(JSON.parse(await old.evaluate((key) => localStorage.getItem(key), STORE_ADDRESS.workoutSessions)).version === WORKOUT_SESSIONS_SCHEMA_VERSION, 'and then saves the sessions at the current version')
assert(await storageFullLine(old).count() === 0, 'and the line is gone')

noErrors()
migrated.noErrors()
await browser.close()
