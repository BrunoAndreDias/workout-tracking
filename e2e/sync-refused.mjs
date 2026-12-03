import { chromium } from 'playwright'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { addGym, appUrl, assert, clickAndReload, createWorkoutPlan, failStoreRequests, FAILED_LOAD, noHorizontalScroll, openFresh, openPage, openWorkoutTab, serverGyms, SHOTS, synced } from './_driver.mjs'
const URL = appUrl()
const REFUSED = 'O servidor recusou uma alteração. Fica guardada neste navegador. Exporta os dados e recarrega.'

const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, expectErrors: [FAILED_LOAD] })
await openFresh(page, URL + '#treino')
await openWorkoutTab(page, 'Material')

const isPut = (request, name) => request.method() === 'PUT' && request.url().endsWith(`/api/stores/${encodeURIComponent(STORE_ADDRESS[name])}`)
const refusal = await failStoreRequests(page, { method: 'PUT', store: 'equipment', status: 400 })
await addGym(page, 'Casa')
const refused = page.getByRole('alert').filter({ hasText: REFUSED })
await refused.waitFor()
await page.screenshot({ path: `${SHOTS}/sync-refused-390.png` })
assert(await noHorizontalScroll(page), 'the refused line fits a 390 px phone')

await addGym(page, 'Ginásio')
await page.evaluate(() => {
  window.dispatchEvent(new Event('online'))
  document.dispatchEvent(new Event('visibilitychange'))
})
await openWorkoutTab(page, 'Plano de treino')
const nextRoundTrip = page.waitForResponse((res) => isPut(res.request(), 'workoutPlans'))
await createWorkoutPlan(page, { name: 'Força' })
await nextRoundTrip
assert(refusal.failed() === 1, `a refused store is not sent again: not after a later change, online, visibilitychange or the next sync of another store (got ${refusal.failed()} PUTs)`)
assert(await serverGyms(page, URL) === '', 'the server does not hold the refused change')

await refusal.restore()
await clickAndReload(page, refused.getByRole('button', { name: 'Recarregar' }))
await synced(page)
assert(await serverGyms(page, URL) === 'Casa|Ginásio', 'after Recarregar the change kept in the browser is sent again')
assert(await refused.count() === 0, 'the refused line is gone')

noErrors()
await browser.close()
