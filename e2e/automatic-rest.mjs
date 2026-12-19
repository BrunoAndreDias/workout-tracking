import { chromium } from 'playwright'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { appUrl, assert, closeSheet, confirmNext, createWorkoutPlan, loadApp, openFresh, openLift, openPage, openSessionCard, openWorkoutTab, readStored, reloadApp, removeLastSet, SETTINGS_SCHEMA_VERSION, SHOTS, storeSent, synced } from './_driver.mjs'
import { openSettings } from './_settings.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const a = await openPage(browser, { today: null, mobile: true, expectErrors: [] })
const { page } = a

const BENCH = 'Flat Barbell Bench Press'
const ROWS = 'Bent Over Barbell Rows'
const bar = (p) => p.getByRole('region', { name: 'Descanso', exact: true })
const settingsStore = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), STORE_ADDRESS.settings)
const restValue = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), DEVICE_ADDRESS.rest)
const inSession = (p) => openSessionCard(p, 'Upper')

await openFresh(page, URL + '#treino')
assert((await settingsStore(page)) === null, 'a fresh browser holds no settings key')
await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await openWorkoutTab(page, 'Registo')
await page.getByRole('button', { name: 'Começar Upper' }).click()
const session = page.getByRole('region', { name: 'Upper', exact: true })
for (const name of [BENCH, ROWS]) {
  await removeLastSet(session, name)
  await removeLastSet(session, name)
  await session.getByLabel(`Repetições da série 1 de ${name}`).fill('8')
}
const toggle = async (name) => {
  await openSessionCard(page, 'Upper')
  const lift = await openLift(session, name)
  const row = lift.getByRole('button', { name: `Série 1 de ${name} feita` })
  if ((await row.count()) > 0) await row.click()
  else await page.getByRole('button', { name: 'Série 1 feita', exact: true }).click()
  await closeSheet(session, name)
}
const set = (n) => ({ click: () => toggle(n === 2 ? ROWS : BENCH) })
const benchSetDone = async () => (await readStored(page)).workoutSessions.sessions[0].exercises[0].sets[0].done

let panel = await openSettings(page)

assert(await panel.getByRole('switch', { name: 'Descanso automático' }).isChecked(), 'Descanso automático is on by default')
assert((await panel.getByText('Começa quando marcas uma série feita').count()) === 1, 'its hint says when a rest starts')
assert((await panel.getByRole('button', { name: 'Repor o descanso entre séries' }).count()) === 0, 'the section has no Repor while it holds the defaults')
assert((await panel.getByRole('button', { name: 'Repor tudo' }).count()) === 0, 'Repor tudo is not offered')
await page.screenshot({ path: `${SHOTS}/automatic-rest-on.png` })
await panel.getByRole('button', { name: 'Fechar' }).click()

await inSession(page)
await set(1).click()
await bar(page).waitFor()
assert(((await restValue(page))?.rest ?? null) !== null, 'with it on, ticking a set starts a rest')
panel = await openSettings(page)
await panel.getByRole('switch', { name: 'Descanso automático' }).click()
await bar(page).waitFor({ state: 'hidden' })
assert((await restValue(page))?.rest === null, 'switching it off ends the running rest at once and clears its device value')
await panel.getByRole('button', { name: 'Fechar' }).click()
await reloadApp(page)
assert((await bar(page).isVisible()) === false, 'a reload shows no bar')

await inSession(page)
await set(2).click()
await page.waitForTimeout(300)
assert((await bar(page).isVisible()) === false && (await restValue(page))?.rest === null, 'with it off, ticking a set starts no rest')
await set(1).click()
assert((await benchSetDone()) === false, 'un-ticking the set that started the earlier rest, with it off, un-ticks it')
await page.waitForTimeout(300)
assert((await bar(page).isVisible()) === false && (await restValue(page))?.rest === null, 'and raises no error, no bar and no running rest')
const stored = await settingsStore(page)
assert(stored?.version === SETTINGS_SCHEMA_VERSION && stored.automaticRest === false, 'the switch is written to the settings Store at the current version')

panel = await openSettings(page)
assert(!(await panel.getByRole('switch', { name: 'Descanso automático' }).isChecked()), 'after the reload the switch still reads off')
assert((await panel.getByText('Desligado: nenhuma barra de descanso').count()) === 1, 'with the off hint')
assert((await panel.locator('.settings-rest').count()) === 0 && (await panel.getByRole('switch', { name: 'Som' }).count()) === 0, 'the lengths and Som are hidden while it is off')
await page.screenshot({ path: `${SHOTS}/automatic-rest-off.png` })
await panel.getByRole('button', { name: 'Fechar' }).click()
await synced(page)

const b = await openPage(browser, { today: null, mobile: true, expectErrors: [] })
await loadApp(b.page, URL + '#treino')
const panelB = await openSettings(b.page)
assert(!(await panelB.getByRole('switch', { name: 'Descanso automático' }).isChecked()), 'a second device on the same data reads the switch off')
await panelB.getByRole('button', { name: 'Fechar' }).click()

panel = await openSettings(page)
await panel.getByRole('switch', { name: 'Descanso automático' }).click()
await panel.getByRole('button', { name: 'Mais 15 segundos de Principal' }).click()
await panel.getByRole('switch', { name: 'Som' }).click()
await panel.getByRole('switch', { name: 'Descanso automático' }).click()
await panel.getByRole('switch', { name: 'Descanso automático' }).click()
const principal = panel.locator('.settings-rest').filter({ hasText: 'Principal' })
assert((await principal.locator('.settings-length').textContent()) === '3:15' && (await principal.getByText('Alterado').count()) === 1, 'turned back on, the lengths come back as they were, Alterado included')
assert(!(await panel.getByRole('switch', { name: 'Som' }).isChecked()), 'and Som comes back off')

const repor = panel.getByRole('button', { name: 'Repor o descanso entre séries' })
assert((await repor.count()) === 1, 'section Repor is shown once the section differs')
await page.screenshot({ path: `${SHOTS}/automatic-rest-changed.png` })
confirmNext(page, /Repor "Descanso entre séries"/, { accept: false })
await repor.click()
assert((await principal.locator('.settings-length').textContent()) === '3:15', 'cancelling the confirm changes nothing')
assert((await repor.count()) === 1, 'and Repor stays')
confirmNext(page, /Repor "Descanso entre séries"/, { accept: true })
await repor.click()
assert((await principal.locator('.settings-length').textContent()) === '3:00', 'confirming puts Principal back to 3:00')
assert((await panel.getByRole('switch', { name: 'Som' }).isChecked()) && (await panel.getByRole('switch', { name: 'Descanso automático' }).isChecked()), 'and Som and Descanso automático back on')
assert((await repor.count()) === 0, 'and Repor goes away')
const headHeight = async () => (await panel.locator('.settings-head').first().boundingBox())?.height
for (const size of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  await panel.getByRole('button', { name: 'Fechar' }).click()
  await page.setViewportSize(size)
  panel = await openSettings(page)
  const without = await headHeight()
  await panel.getByRole('switch', { name: 'Som' }).click()
  assert((await repor.count()) === 1 && without === (await headHeight()), `the section header keeps its height with and without Repor at ${size.width} px`)
  await panel.getByRole('switch', { name: 'Som' }).click()
}
await panel.getByRole('button', { name: 'Fechar' }).click()
await page.setViewportSize({ width: 390, height: 844 })

await inSession(page)
await set(3).click()
await bar(page).waitFor()
await synced(page)
await reloadApp(b.page)
const panel2 = await openSettings(b.page)
assert(await panel2.getByRole('switch', { name: 'Descanso automático' }).isChecked(), 'the other device reads the switch back on after a reload')
const sentOff = storeSent(b.page, 'settings')
await panel2.getByRole('switch', { name: 'Descanso automático' }).click()
assert(!(await panel2.getByRole('switch', { name: 'Descanso automático' }).isChecked()), 'the other device switches it off')
await sentOff
await synced(b.page)
await panel2.getByRole('button', { name: 'Fechar' }).click()
await reloadApp(page)
assert((await bar(page).isVisible()) === false && (await restValue(page))?.rest === null, 'a change that arrives from another device ends the running rest and clears its device value')

a.noErrors()
b.noErrors()
await browser.close()
