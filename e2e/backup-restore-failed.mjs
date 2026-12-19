import { chromium } from 'playwright'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { addGym, allowWrites, appUrl, assert, createWorkoutPlan, openFresh, openPage, openWorkoutTab, refuseWrites, SHOTS, storageFullLine, REAL_CLOCK } from './_driver.mjs'
import { closeSettings, openSettings } from './_settings.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, expectErrors: [], today: REAL_CLOCK })
await openFresh(page, URL + '#treino')

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await openWorkoutTab(page, 'Material')
await addGym(page, 'Ginásio', [])

await openSettings(page)
const data = page.getByRole('region', { name: 'Dados' })
await data.getByLabel('Ficheiro de dados').setInputFiles('e2e/fixtures/treino-backup.json')
const panel = page.getByRole('dialog', { name: 'Cópia de segurança' })
await panel.locator('.backup-summary').waitFor()
await refuseWrites(page, { keys: [STORE_ADDRESS.equipment], times: 1, thenKeys: [STORE_ADDRESS.workoutPlans], prefixes: [] })
await panel.getByRole('button', { name: 'Juntar aos meus dados' }).click()
const restoreFailed = 'Não foi possível guardar os dados e também não foi possível repor os anteriores. Exporta uma cópia antes de recarregar.'
await data.getByRole('alert').filter({ hasText: restoreFailed }).waitFor()
assert(await storageFullLine(page).count() === 1, 'an apply whose restore the storage refuses shows the restore message and the storage-full line')
await allowWrites(page)

await panel.getByRole('button', { name: 'Fechar' }).click()
await closeSettings(page)
await openWorkoutTab(page, 'Material')
await addGym(page, 'Casa de férias', [])
await page.waitForFunction((key) => localStorage.getItem(key)?.includes('Casa de férias'), STORE_ADDRESS.equipment)
assert(await storageFullLine(page).count() === 1, 'a later save of the store the apply failed on leaves the storage-full line on, since the plans the restore could not put back are still unsaved')
await page.screenshot({ path: `${SHOTS}/backup-restore-failed.png` })

noErrors()
await browser.close()
