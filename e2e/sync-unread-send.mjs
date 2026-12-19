import { chromium } from 'playwright'
import { addGym, appUrl, assert, clickAndReload, createWorkoutPlan, failedLine, failReadAfterNextWrite, noHorizontalScroll, openFresh, openPage, openWorkoutTab, readServerStore, serverGyms, SHOTS, storeSent, synced, unreadLine, REAL_CLOCK } from './_driver.mjs'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
const URL = await appUrl()

const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, expectErrors: [/^Reading workout-tracking:equipment failed/], today: REAL_CLOCK })
await openFresh(page, URL + '#treino')
await openWorkoutTab(page, 'Material')
await addGym(page, 'Casa', [])
await synced(page)

await failReadAfterNextWrite(page, STORE_ADDRESS.equipment)
await addGym(page, 'Ginásio', [])
const unread = unreadLine(page)
await unread.waitFor()
await page.screenshot({ path: `${SHOTS}/sync-unread-send-390.png` })
assert((await unread.textContent()).includes(': material.'), 'a store the browser refuses to read during a send is named in the unread line')
assert(await failedLine(page).count() === 0, 'a refused read is not shown as a bug in Treino')
assert(await noHorizontalScroll(page, []), 'the unread line fits a 390 px phone')
assert(await serverGyms(page, URL) === 'Casa', 'the store that could not be read is not sent in that page')

await openWorkoutTab(page, 'Plano de treino')
const planSent = storeSent(page, 'workoutPlans')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await planSent
assert((await readServerStore(page, URL, 'workoutPlans'))?.plans.some((plan) => plan.name === 'Força'), 'the other stores are still sent')

await clickAndReload(page, unread.getByRole('button', { name: 'Recarregar' }))
await synced(page)
assert(await unread.count() === 0, 'Recarregar reads the store again and the line is gone')
assert(await serverGyms(page, URL) === 'Casa|Ginásio', 'the next start sends the change that was kept')

noErrors()
await browser.close()
