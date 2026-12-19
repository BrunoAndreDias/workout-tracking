import { chromium } from 'playwright'
import { addGym, appUrl, assert, blockStorage, clickAndReload, failStoreRequests, FAILED_LOAD, loadApp, noHorizontalScroll, offlineLine, openFresh, openPage, openWorkoutTab, readOnlyLine, serverGyms, SHOTS, synced, REAL_CLOCK } from './_driver.mjs'
import { closeSettings, openSettings } from './_settings.mjs'
const URL = await appUrl()
const BROKEN = 'O servidor respondeu com um erro. As alterações ficam neste navegador, e o Treino tenta outra vez a cada minuto.'
const SYNC_ERROR = /^Sync: the server answered with an error 500/
const START_ERROR = /^Reading the server copy failed: the server answered with an error 500/

const browser = await chromium.launch()
const synced500 = await openPage(browser, { mobile: true, expectErrors: [FAILED_LOAD, SYNC_ERROR], today: REAL_CLOCK })
const { page } = synced500
await openFresh(page, URL + '#treino')
await openWorkoutTab(page, 'Material')
const failing = await failStoreRequests(page, { status: 500, method: null, store: null })
await addGym(page, 'Casa', [])
const broken = page.getByRole('alert').filter({ hasText: BROKEN })
await broken.waitFor()
await page.screenshot({ path: `${SHOTS}/sync-broken-390.png` })
assert(await offlineLine(page).count() === 0, 'a server that answers 500 does not read as the server being unreachable')
assert(await noHorizontalScroll(page, []), 'the broken line fits a 390 px phone')
await failing.restore()
assert(await serverGyms(page, URL) === '', 'the change the server failed on has not reached it')
await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
await synced(page)
await broken.waitFor({ state: 'detached' })
assert(await serverGyms(page, URL) === 'Casa', 'once the server answers, the change kept in the browser is sent and the line goes')
synced500.noErrors()

const blocked = await openPage(browser, { mobile: true, expectErrors: [FAILED_LOAD, START_ERROR], today: REAL_CLOCK })
await blockStorage(blocked.page)
const startFailing = await failStoreRequests(blocked.page, { status: 500, method: null, store: null })
await loadApp(blocked.page, URL + '#treino')
const noData = blocked.page.getByRole('alert').filter({ hasText: 'Só leitura: este navegador não deixa o Treino guardar dados, e o servidor respondeu com um erro. Não há dados para mostrar.' })
await noData.waitFor()
await blocked.page.screenshot({ path: `${SHOTS}/sync-broken-read-only-390.png` })
assert(await blocked.page.getByText('o servidor não respondeu').count() === 0, 'a blocked browser whose server answers 500 does not say the server is down')
await openSettings(blocked.page)
await blocked.page.getByRole('button', { name: 'Exportar dados' }).click()
await blocked.page.getByRole('alert').filter({ hasText: 'O servidor respondeu com um erro: não há dados para exportar.' }).waitFor()
await closeSettings(blocked.page)
await startFailing.restore()
await clickAndReload(blocked.page, noData.getByRole('button', { name: 'Recarregar' }))
await readOnlyLine(blocked.page).waitFor()
assert(await noData.count() === 0, 'Recarregar with the server fixed opens on its stores')
blocked.noErrors()

await browser.close()
