import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { addGym, appUrl, assert, blockStorage, clickAndReload, exportBackupFile, FAILED_LOAD, failFirstReadOnNextLoad, failReadOnNextLoad, failStoreRequests, leaveFocus, loadApp, longDate, noHorizontalScroll, openFinish, openPage, openSessionCard, openWorkoutTab, readOnlyLine, readServerStore, seedStored, serverGyms, SETTINGS_SCHEMA_VERSION, SHOTS, storageFullLine, synced, unreadLine } from './_driver.mjs'
const URL = await appUrl()
const fixture = JSON.parse(readFileSync('e2e/fixtures/treino-backup.json', 'utf8'))
const DAY = '#treino/2026-05-01'
const [forca] = fixture.stores.workoutPlans.plans
const seeded = {
  ...fixture.stores,
  workoutPlans: { ...fixture.stores.workoutPlans, plans: [forca, { ...forca, id: 'wp-2', name: 'Hipertrofia', blocks: forca.blocks.map((b) => ({ ...b, id: 'wb-2', name: 'Bloco H', days: b.days.map((d) => ({ ...d, id: `${d.id}-h` })) })), start: null }] },
  equipment: { ...fixture.stores.equipment, gyms: [...fixture.stores.equipment.gyms, { id: 'gym-rua', name: 'Rua', has: [] }] },
  settings: { version: SETTINGS_SCHEMA_VERSION, rest: { main: 240, secondary: 120, isolation: 90, abs: 60 }, sound: true, automaticRest: true },
}

async function addGymAndSync(page) {
  await openWorkoutTab(page, 'Material')
  await addGym(page, 'Rua', [])
  await synced(page)
  assert(await serverGyms(page, URL) === 'Casa|Rua', 'a later change to another store reaches the server')
  await openWorkoutTab(page, 'Registo')
}

const browser = await chromium.launch()
const blocked = await openPage(browser, { mobile: true, acceptDownloads: true, expectErrors: [], today: null })
const page = blocked.page
await seedStored(page, URL, seeded)
await blockStorage(page)
await loadApp(page, URL + DAY)
await readOnlyLine(page).waitFor()
const upper = page.getByRole('region', { name: 'Upper', exact: true })
assert(await upper.getByRole('button', { name: 'Continuar o treino' }).count() + await upper.getByRole('button', { name: 'Abrir' }).count() === 1, 'a browser that blocks its storage shows the server’s sessions')
assert(await page.getByRole('button', { name: 'Importar dados' }).count() === 0, 'and offers no import')
await page.screenshot({ path: `${SHOTS}/storage-blocked-390.png` })
assert(await noHorizontalScroll(page, []), 'the read-only line fits a 390 px phone')

await openSessionCard(page, 'Upper')
assert(await upper.getByRole('group', { name: 'Supino' }).count() === 1, 'and opens one of them in the focus view')
await page.getByRole('button', { name: 'Mais', exact: true }).click()
assert(await page.getByRole('menuitem', { name: 'Eliminar treino' }).isDisabled(), 'a read-only page disables deleting a session')
await page.keyboard.press('Escape')
await upper.getByRole('button', { name: /^Supino/ }).click()
assert(await upper.getByRole('textbox', { name: 'Kg da série 1 de Supino' }).isDisabled(), 'and typing a weight')
assert(await upper.getByRole('button', { name: 'RIR de Supino' }).isDisabled() && await upper.getByRole('button', { name: 'RIR da série 1 de Supino' }).isDisabled(), 'and both RIR buttons')
await openFinish(page)
const note = page.getByRole('textbox', { name: 'Notas do treino' })
assert(await note.isDisabled(), 'and writing a note')
await leaveFocus(page)
assert(await page.getByRole('button', { name: 'Dia anterior' }).isEnabled() && await page.locator('.theme-toggle').isEnabled(), 'but leaves the day and the theme free to change')
await page.getByRole('button', { name: 'Dia seguinte' }).click()
await page.getByRole('button', { name: 'Dia anterior' }).click()
await page.locator('.date-stepper h2', { hasText: longDate.format(new Date(2026, 4, 1)) }).waitFor()
await openWorkoutTab(page, 'Plano de treino')
assert(await page.getByRole('button', { name: 'Mudar o nome do plano' }).isDisabled() && await page.getByRole('textbox', { name: 'Semanas de Bloco A' }).isDisabled(), 'the plan cannot be edited')
await page.getByRole('navigation', { name: 'Dias de Bloco A' }).getByRole('button', { name: 'Lower' }).click()
await page.getByRole('region', { name: 'Lower' }).waitFor()
const plans = page.getByRole('navigation', { name: 'Planos de treino' })
await plans.getByRole('button', { name: 'Hipertrofia' }).click()
await page.getByRole('navigation', { name: 'Dias de Bloco H' }).waitFor()
assert(await plans.getByRole('button', { name: 'Hipertrofia' }).getAttribute('aria-current') === 'page', 'another plan can be viewed')
assert(await plans.getByRole('button', { name: 'Novo plano' }).isDisabled(), 'but not created')
await openWorkoutTab(page, 'Material')
assert(await page.getByRole('textbox', { name: 'Nome do novo local' }).isDisabled(), 'nor the material')
const gyms = page.getByRole('group', { name: 'Local ativo' })
await gyms.getByRole('button', { name: 'Rua' }).click()
await page.getByRole('list', { name: 'Material em Rua' }).waitFor()
assert(await gyms.getByRole('button', { name: 'Rua' }).getAttribute('aria-pressed') === 'true', 'another Local’s material can be viewed')
assert(await page.getByRole('checkbox', { name: 'Elásticos' }).isDisabled(), 'but not changed')
await page.getByRole('button', { name: 'Definições' }).click()
const settings = page.getByRole('dialog', { name: 'Definições' })
assert(await settings.locator('.settings-rest', { hasText: 'Principal' }).locator('.settings-length').textContent() === '4:00', 'Definições shows the server’s rest lengths')
assert(await settings.getByRole('button', { name: 'Mais 15 segundos de Secundário' }).isDisabled() && await settings.getByRole('button', { name: 'Menos 15 segundos de Secundário' }).isDisabled() && await settings.getByRole('button', { name: 'Repor o descanso de Principal' }).isDisabled(), 'but its steppers and Repor are disabled')
assert(await settings.getByRole('switch', { name: 'Som' }).isDisabled(), 'and so is the Som switch')
assert(await settings.getByRole('switch', { name: 'Descanso automático' }).isDisabled() && await settings.getByRole('button', { name: 'Repor o descanso entre séries' }).isDisabled(), 'and so are the Descanso automático switch and the section Repor')
assert(await settings.getByRole('button', { name: 'Repor tudo' }).count() === 0, 'Repor tudo stays hidden while one section differs')
await settings.getByRole('button', { name: 'Fechar' }).click()
await openWorkoutTab(page, 'Plano de treino')
assert(await plans.getByRole('button', { name: 'Hipertrofia' }).getAttribute('aria-current') === 'page', 'the viewed plan stays across tabs')
await openWorkoutTab(page, 'Registo')

const { file } = await exportBackupFile(page, page)
assert(Object.keys(file.stores).join() === Object.keys(seeded).join() && file.stores.workoutSessions.sessions.map((s) => s.id).join() === 'ws-1', 'Exportar dados exports the server’s copy of every store')
blocked.noErrors()

const offline = await openPage(browser, { mobile: true, acceptDownloads: true, expectErrors: [FAILED_LOAD], today: null })
await seedStored(offline.page, URL, fixture.stores)
await blockStorage(offline.page)
const unreachable = await failStoreRequests(offline.page, { method: null, store: null, status: null })
await loadApp(offline.page, URL + DAY)
const unreached = offline.page.getByRole('alert').filter({ hasText: 'Só leitura: este navegador não deixa o Treino guardar dados, e o servidor não respondeu. Não há dados para mostrar.' })
await unreached.waitFor()
assert(await readOnlyLine(offline.page).count() === 0 && await unreadLine(offline.page).count() === 0, 'a blocked browser that cannot reach the server does not claim to show the server’s data')
let downloads = 0
offline.page.on('download', () => downloads++)
await offline.page.getByRole('button', { name: 'Exportar dados' }).click()
await offline.page.getByRole('alert').filter({ hasText: 'O servidor não respondeu: não há dados para exportar.' }).waitFor()
assert(downloads === 0, 'its export is refused and downloads no file')
assert(await offline.page.getByText('Os dados guardados no navegador não se conseguem ler').count() === 0, 'and does not blame the data in this browser')
await unreachable.restore()
await clickAndReload(offline.page, unreached.getByRole('button', { name: 'Recarregar' }))
await readOnlyLine(offline.page).waitFor()
assert(await offline.page.getByRole('region', { name: 'Upper', exact: true }).count() === 1, 'Recarregar with the server back shows its sessions')
offline.noErrors()

const unread = await openPage(browser, { mobile: true, expectErrors: [/^Reading workout-tracking:workout-sessions failed/], today: null })
await seedStored(unread.page, URL, fixture.stores)
await failReadOnNextLoad(unread.page, STORE_ADDRESS.workoutSessions)
await loadApp(unread.page, URL + DAY)
await unreadLine(unread.page).waitFor()
assert((await unreadLine(unread.page).textContent()).includes(': treinos.'), 'a store whose read throws at start is named in the line')
await unread.page.getByRole('button', { name: 'Treino livre' }).click()
await addGymAndSync(unread.page)
await clickAndReload(unread.page, unreadLine(unread.page).getByRole('button', { name: 'Recarregar' }))
await unread.page.getByRole('region', { name: 'Upper', exact: true }).waitFor()
assert(await unreadLine(unread.page).count() === 0, 'Recarregar reads the sessions again and the line is gone')
unread.noErrors()

const atStart = await openPage(browser, { mobile: true, expectErrors: [/^Reading workout-tracking:workout-sessions failed/], today: null })
await seedStored(atStart.page, URL, fixture.stores)
await failFirstReadOnNextLoad(atStart.page, STORE_ADDRESS.workoutSessions)
await loadApp(atStart.page, URL + DAY)
await unreadLine(atStart.page).waitFor()
assert((await unreadLine(atStart.page).textContent()).includes(': treinos.'), 'a store whose read throws as the sync starts is named in the same line, not the crash page')
await atStart.page.getByRole('button', { name: 'Treino livre' }).click()
await addGymAndSync(atStart.page)
assert((await readServerStore(atStart.page, URL, 'workoutSessions')).sessions.map((s) => s.id).join() === 'ws-1', 'a session logged after it does not reach the server')
await clickAndReload(atStart.page, unreadLine(atStart.page).getByRole('button', { name: 'Recarregar' }))
await atStart.page.getByRole('region', { name: 'Upper', exact: true }).waitFor()
assert(await unreadLine(atStart.page).count() === 0, 'Recarregar syncs the sessions and the line is gone')
atStart.noErrors()

const midSession = await openPage(browser, { mobile: true, expectErrors: [/^Reading workout-tracking:equipment failed/], today: null })
await seedStored(midSession.page, URL, fixture.stores)
await loadApp(midSession.page, URL + DAY)
await midSession.page.evaluate((key) => {
  const { getItem } = Storage.prototype
  Storage.prototype.getItem = function (k) {
    if (k === key) throw new DOMException('The operation is insecure.', 'SecurityError')
    return getItem.call(this, k)
  }
}, STORE_ADDRESS.equipment)
await openWorkoutTab(midSession.page, 'Material')
await addGym(midSession.page, 'Rua', [])
await unreadLine(midSession.page).waitFor()
assert((await unreadLine(midSession.page).textContent()).includes(': material.'), 'a store whose read before a save is refused is named in the unread line')
assert(await storageFullLine(midSession.page).count() === 0, 'and the storage-full line does not show')
midSession.noErrors()

await browser.close()
