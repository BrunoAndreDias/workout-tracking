import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { STORE_KEY } from '../src/domain/storeKeys.ts'
import { appUrl, assert, blockStorage, clickAndReload, failReadOnNextLoad, noHorizontalScroll, openPage, readOnlyLine, readServerStore, rendered, seedStored, SHOTS, unreadLine } from './_driver.mjs'
const URL = appUrl()
const fixture = JSON.parse(readFileSync('e2e/fixtures/treino-backup.json', 'utf8'))
const DAY = '#treino/2026-05-01'

const browser = await chromium.launch()
const blocked = await openPage(browser, { mobile: true, acceptDownloads: true })
const page = blocked.page
page.on('dialog', (d) => void d.accept())
await seedStored(page, URL, fixture.stores)
await blockStorage(page)
await page.goto(URL + DAY)
await rendered(page)
await readOnlyLine(page).waitFor()
const push = page.getByRole('region', { name: 'Push', exact: true })
assert(await push.getByRole('group', { name: 'Supino' }).count() === 1, 'a browser that blocks its storage shows the server’s sessions')
assert(await page.getByRole('button', { name: 'Importar dados' }).count() === 0, 'and offers no import')
await page.screenshot({ path: `${SHOTS}/storage-blocked-390.png` })
assert(await noHorizontalScroll(page), 'the read-only line fits a 390 px phone')

await push.getByRole('button', { name: 'Eliminar treino' }).click()
await page.waitForTimeout(500)
assert(await push.count() === 1, 'deleting a session changes nothing while read-only')
assert(JSON.stringify(await readServerStore(page, URL, 'workoutSessions')) === JSON.stringify(fixture.stores.workoutSessions), 'and the server keeps its sessions')

const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar dados' }).click()])
const file = JSON.parse(readFileSync(await download.path(), 'utf8'))
assert(Object.keys(file.stores).join() === Object.keys(fixture.stores).join() && file.stores.workoutSessions.sessions.map((s) => s.id).join() === 'ws-1', 'Exportar dados exports the server’s copy of every store')
blocked.noErrors()

const unread = await openPage(browser, { mobile: true })
await seedStored(unread.page, URL, fixture.stores)
await failReadOnNextLoad(unread.page, STORE_KEY.workoutSessions)
await unread.page.goto(URL + DAY)
await rendered(unread.page)
await unreadLine(unread.page).waitFor()
assert((await unreadLine(unread.page).textContent()).includes(': treinos.'), 'a store whose read throws at start is named in the line')
await unread.page.getByRole('button', { name: 'Treino livre' }).click()
await unread.page.waitForTimeout(800)
const local = await unread.page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORE_KEY.workoutSessions)
assert(local.sessions.map((s) => s.id).join() === 'ws-1', 'a session logged after the failed read does not replace the stored sessions')
assert((await readServerStore(unread.page, URL, 'workoutSessions')).sessions.map((s) => s.id).join() === 'ws-1', 'nor reaches the server')
await clickAndReload(unread.page, unreadLine(unread.page).getByRole('button', { name: 'Recarregar' }))
await unread.page.getByRole('region', { name: 'Push', exact: true }).waitFor()
assert(await unreadLine(unread.page).count() === 0, 'Recarregar reads the sessions again and the line is gone')
unread.noErrors()

await browser.close()
