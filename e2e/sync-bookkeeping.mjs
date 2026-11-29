import { chromium } from 'playwright'
import { DEVICE_KEY, STORE_KEY } from '../src/domain/storeKeys.ts'
import { addGym, appUrl, assert, clickAndReload, conflictLine, noHorizontalScroll, offlineLine, openFresh, openPage, openWorkoutTab, readServerStore, readStored, refuseWrites, refuseWritesOnNextLoad, reloadApp, rendered, SHOTS, storageFullLine, synced } from './_driver.mjs'
const URL = appUrl()

const browser = await chromium.launch()
const a = await openPage(browser, { mobile: true, allowFailedLoads: true })
const page = a.page
await openFresh(page, URL + '#treino')
await openWorkoutTab(page, 'Material')
await addGym(page, 'Casa')
await synced(page)
const serverGyms = async () => ((await readServerStore(page, URL, 'equipment'))?.gyms ?? []).map((g) => g.name).join('|')
const localGyms = async () => ((await readStored(page)).equipment?.gyms ?? []).map((g) => g.name).join('|')

await page.route('**/api/stores/**', (route) => (route.request().method() === 'PUT' ? route.abort() : route.continue()))
await refuseWrites(page, { keys: [DEVICE_KEY.sync] })
await addGym(page, 'Ginásio')
await storageFullLine(page).waitFor()
await offlineLine(page).waitFor()
await page.screenshot({ path: `${SHOTS}/sync-bookkeeping-full-390.png` })
assert(await noHorizontalScroll(page), 'the storage-full and offline lines fit a 390 px phone')
assert(JSON.parse(await page.evaluate((key) => localStorage.getItem(key), DEVICE_KEY.sync)).pending.length === 0, 'the bookkeeping did not record the change')
assert(await localGyms() === 'Casa|Ginásio' && (await serverGyms()) === 'Casa', 'the change is kept in the browser and has not reached the server')

await reloadApp(page)
await page.unroute('**/api/stores/**')
await page.evaluate(() => window.dispatchEvent(new Event('online')))
await synced(page)
assert(await serverGyms() === 'Casa|Ginásio', 'the next start sends the change, since its text differs from the one last synced')

const other = await openPage(browser, { allowFailedLoads: true })
await other.page.goto(URL + '#treino')
await rendered(other.page)
await openWorkoutTab(other.page, 'Material')
await addGym(other.page, 'Rua')
await synced(other.page)

await refuseWritesOnNextLoad(page, { keys: [STORE_KEY.equipment] })
await reloadApp(page)
const conflict = conflictLine(page)
await conflict.waitFor()
await storageFullLine(page).waitFor()
await page.screenshot({ path: `${SHOTS}/sync-bookkeeping-take-390.png` })
assert(await localGyms() === 'Casa|Ginásio', 'a server copy the storage refuses leaves the old copy in place')
await clickAndReload(page, conflict.getByRole('button', { name: 'Recarregar' }))
await openWorkoutTab(page, 'Material')
assert(await localGyms() === 'Casa|Ginásio|Rua', 'Recarregar with room takes the server’s copy')
assert(await conflict.count() === 0 && (await storageFullLine(page).count()) === 0, 'both lines are gone')
assert(await page.evaluate((prefix) => Object.keys(localStorage).some((k) => k.startsWith(prefix)), `${STORE_KEY.equipment}:unsynced:`), 'the browser’s own copy is kept aside before the server’s replaces it')

a.noErrors()
other.noErrors()
await browser.close()
