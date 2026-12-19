import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { appUrl, assert, exportBackupFile, failExport, openPage, readStored, rendered, seedStored, SHOTS, REAL_CLOCK } from './_driver.mjs'
import { openSettings } from './_settings.mjs'
const URL = await appUrl()
const fixture = JSON.parse(readFileSync('e2e/fixtures/treino-backup.json', 'utf8'))

const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, {
  mobile: true,
  acceptDownloads: true,
  expectErrors: [/^Failed to load resource: net::ERR_FAILED/, /Failed to fetch dynamically imported module: .*\/src\/App\.tsx/, /Error: crash test/, /Error: export test/, /export bug/, /save bug/],
  today: REAL_CLOCK,
})
const crash = page.getByRole('heading', { name: 'Algo correu mal no Treino.' })

await seedStored(page, URL, fixture.stores)
await page.route('**/src/App.tsx*', (route) => route.abort())
await page.goto(URL + '#treino')
await crash.waitFor()
assert(await page.getByText('Os teus dados continuam neste navegador.').count() === 1, 'a failed start shows the crash page')
await page.screenshot({ path: `${SHOTS}/crash-start.png` })

const { file, download } = await exportBackupFile(page, page)
assert(download.suggestedFilename().startsWith('treino-'), 'Exportar dados downloads the Backup file')
assert(file.app === 'workout-tracking' && file.version === 1, 'the file is a Treino Backup')
const held = await readStored(page)
assert(Object.keys(fixture.stores).every((name) => JSON.stringify(file.stores[name]) === JSON.stringify(held[name])), 'the file holds every store, read straight from the browser')

await failExport(page)
await page.getByRole('button', { name: 'Exportar dados' }).click()
await page.getByRole('alert').waitFor()
assert(await page.getByRole('alert').textContent() === 'Não foi possível exportar os dados.', 'a failed export on the crash page shows a message')

await page.unroute('**/src/App.tsx*')
await page.route('**/src/ui/SyncLine.tsx*', (route) => route.fulfill({ contentType: 'text/javascript', body: "export function SyncLine() { throw new Error('crash test') }" }))
await page.getByRole('button', { name: 'Recarregar' }).click()
await crash.waitFor()
assert(await page.getByRole('button', { name: 'Exportar dados' }).count() === 1, 'a render that throws shows the crash page')

await page.unroute('**/src/ui/SyncLine.tsx*')
await page.getByRole('button', { name: 'Recarregar' }).click()
await rendered(page)
assert(await crash.count() === 0, 'Recarregar starts the app again')
await openSettings(page)
await page.getByRole('region', { name: 'Dados' }).waitFor()

await page.evaluate(() => {
  window.e2eGetItem = Storage.prototype.getItem
  Storage.prototype.getItem = () => {
    throw new TypeError('export bug')
  }
})
await page.getByRole('region', { name: 'Dados' }).getByRole('button', { name: 'Exportar dados' }).click()
await crash.waitFor()
assert(await page.getByText('Os teus dados continuam neste navegador.').count() === 1, 'a bug while exporting from Definições shows the crash page, not an export message')
await page.screenshot({ path: `${SHOTS}/crash-export-bug.png` })
await page.getByRole('button', { name: 'Exportar dados' }).click()
await page.getByRole('alert').waitFor()
assert(await page.getByRole('alert').textContent() === 'Não foi possível exportar os dados.', 'a bug while exporting from the crash page shows the export message')
await page.evaluate(() => (Storage.prototype.getItem = window.e2eGetItem))
await page.getByRole('button', { name: 'Recarregar' }).click()
await rendered(page)
assert(await crash.count() === 0, 'Recarregar starts the app again after the export bug')

await openSettings(page)
await page.evaluate(() => {
  const setItem = Storage.prototype.setItem
  Storage.prototype.setItem = function (key, value) {
    if (key.startsWith('workout-tracking:settings')) throw new TypeError('save bug')
    return setItem.call(this, key, value)
  }
})
await page.getByRole('button', { name: 'Mais 15 segundos de Principal' }).click()
await crash.waitFor()
assert(await page.getByRole('button', { name: 'Exportar dados' }).count() === 1, 'a bug while saving, outside a render, shows the crash page')
await page.screenshot({ path: `${SHOTS}/crash-save-bug.png` })

noErrors()
await browser.close()
