import { chromium } from 'playwright'
import { addGym, appUrl, assert, clickAndReload, failedLine, failReadAfterNextWrite, noHorizontalScroll, offlineLine, openFresh, openPage, openWorkoutTab, readServerStore, SHOTS, synced, SYNC_FAILED_ERROR } from './_driver.mjs'
import { STORE_KEY } from '../src/domain/storeKeys.ts'
const URL = appUrl()

const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, expectErrors: [SYNC_FAILED_ERROR] })
await openFresh(page, URL + '#treino')
await openWorkoutTab(page, 'Material')
await addGym(page, 'Casa')
await synced(page)
const gyms = async () => ((await readServerStore(page, URL, 'equipment'))?.gyms ?? []).map((g) => g.name).join('|')

await failReadAfterNextWrite(page, STORE_KEY.equipment)
await addGym(page, 'Ginásio')
const failed = failedLine(page)
await failed.waitFor()
await page.screenshot({ path: `${SHOTS}/sync-failed-390.png` })
assert(await offlineLine(page).count() === 0, 'an error in the sync code does not read as the server being unreachable')
assert(await noHorizontalScroll(page), 'the failed line fits a 390 px phone')
assert(await gyms() === 'Casa', 'the change that failed has not reached the server')

await addGym(page, 'Rua')
await synced(page)
assert(await gyms() === 'Casa|Ginásio|Rua', 'a later change still sends the waiting one')
assert(await failed.count() === 1, 'the failed line stays until a reload')

await clickAndReload(page, failed.getByRole('button', { name: 'Recarregar' }))
await synced(page)
assert(await failed.count() === 0, 'Recarregar clears the failed line')

noErrors()
await browser.close()
