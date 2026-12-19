import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'node:fs'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { allowWrites, appUrl, assert, clickAndReload, confirmNext, EXERCISES_SCHEMA_VERSION, exportBackupFile, failExport, loadApp, openFresh, openPage, openWorkoutTab, readStored, refuseWrites, SHOTS, storageFullLine, REAL_CLOCK } from './_driver.mjs'
import { closeSettings, openSettings } from './_settings.mjs'
const URL = await appUrl()
const FIXTURE = 'e2e/fixtures/treino-backup.json'
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, acceptDownloads: true, expectErrors: [/Error: export test/, /Backup could not read the file/], today: REAL_CLOCK })
await openFresh(page, URL + '#treino')

assert(await page.getByRole('button', { name: 'Exportar dados' }).count() === 0 && await page.getByRole('button', { name: 'Importar dados' }).count() === 0, 'no Treino tab shows the Backup buttons')
await openSettings(page)
const data = page.getByRole('region', { name: 'Dados' })
assert(await data.getByRole('button', { name: 'Exportar dados' }).getAttribute('aria-describedby') !== null && await data.getByText('Guarda uma cópia num ficheiro').count() === 1, 'Definições offers Exportar dados with its note')
assert(await data.getByRole('button', { name: 'Importar dados' }).count() === 1, 'and Importar dados')
const mealApp = `${SHOTS}/backup-meal-app.json`
writeFileSync(mealApp, JSON.stringify({ app: 'plano-alimentar', version: 1, stores: { exercises: { version: 1, exercises: [{ id: 'ex-supino', name: 'Supino' }] } } }))
await data.getByLabel('Ficheiro de dados').setInputFiles(mealApp)
const rejected = data.getByRole('alert')
await rejected.waitFor()
assert(await rejected.textContent() === 'Este ficheiro não é uma cópia de segurança do Treino.', 'a Backup from the meal app is rejected like any other foreign file')

const notJson = `${SHOTS}/backup-not-json.json`
writeFileSync(notJson, '{nope')
await data.getByLabel('Ficheiro de dados').setInputFiles(notJson)
await rejected.filter({ hasText: 'não é um JSON válido' }).waitFor()
assert(await rejected.textContent() === 'Não foi possível ler o ficheiro: não é um JSON válido. Não foi alterado nada.', 'a file that is not JSON is rejected as such')

const unreadable = `${SHOTS}/backup-unreadable.json`
writeFileSync(unreadable, readFileSync(FIXTURE, 'utf8'))
await page.evaluate(() => {
  const text = Blob.prototype.text
  Blob.prototype.text = function () {
    Blob.prototype.text = text
    return Promise.reject(new DOMException('e2e: file gone', 'NotReadableError'))
  }
})
await data.getByLabel('Ficheiro de dados').setInputFiles(unreadable)
await rejected.filter({ hasText: 'Não foi possível ler o ficheiro. ' }).waitFor()
assert(await rejected.textContent() === 'Não foi possível ler o ficheiro. Não foi alterado nada.', 'a file the browser cannot read says so, not that it is not JSON')
assert(await page.getByRole('dialog', { name: 'Cópia de segurança' }).count() === 0, 'and opens no import panel')

await closeSettings(page)
await openWorkoutTab(page, 'Material')
await page.getByRole('textbox', { name: 'Novo material' }).fill('ELÁSTICOS')
await page.getByRole('button', { name: 'Adicionar material' }).click()
await page.getByRole('region', { name: 'O teu material' }).getByText('ELÁSTICOS', { exact: true }).waitFor()
await openSettings(page)
await data.getByLabel('Ficheiro de dados').setInputFiles(FIXTURE)
const panel = page.getByRole('dialog', { name: 'Cópia de segurança' })
await panel.locator('.backup-summary').waitFor()
const summary = await panel.locator('.backup-summary').textContent()
assert(summary === '1 plano de treino, 1 treino, 1 local de treino', `a Treino Backup reads as its stores (got ${summary})`)
await page.screenshot({ path: `${SHOTS}/backup-import-preview.png` })
await clickAndReload(page, panel.getByRole('button', { name: 'Juntar aos meus dados' }))

const stored = await readStored(page)
assert(stored.workoutPlans.plans.map((p) => p.name).join() === 'Força', 'the workout plan came in')
assert(stored.workoutSessions.sessions[0].note.text === 'Bom treino', 'the session came in with its note')
assert(stored.equipment.gyms.map((g) => g.name).join() === 'Casa', 'the material came in')
const [own, ...others] = stored.equipment.custom
assert(own.name === 'ELÁSTICOS' && others.length === 0, `the file’s Elásticos is the user’s ELÁSTICOS, not a second one (got ${JSON.stringify(stored.equipment.custom)})`)
assert(JSON.stringify(stored.equipment.gyms[0].has) === JSON.stringify([own.id]), 'and the file’s Local has the user’s one')

const raw = () => page.evaluate((keys) => keys.map((key) => localStorage.getItem(key)), Object.values(STORE_ADDRESS))
const copies = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(':replaced:')).map((k) => [k.slice(0, k.indexOf(':replaced:')), localStorage.getItem(k)]))
const SAME = '1 plano de treino, 1 treino, 1 local de treino'
const REPLACE_ALL = `Substituir tudo?\n\nVais perder o que tens agora: ${SAME}.\nFicas com o que está no ficheiro: ${SAME}.`
const replaceAllButton = () => {
  confirmNext(page, REPLACE_ALL, { accept: true })
  return panel.getByRole('button', { name: 'Substituir tudo' })
}
const before = await raw()
const clash = `${SHOTS}/backup-clash.json`
const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8'))
const sets = (...kg) => kg.map((k) => ({ done: true, reps: 8, kg: k, rir: null }))
writeFileSync(clash, JSON.stringify({
  ...fixture,
  stores: {
    exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'ex-supino', name: 'Supino inclinado' }, { id: 'ex-outro', name: 'SUPINO' }] },
    workoutSessions: { version: 3, sessions: [{ id: 'ws-clash', date: '2026-05-03', workoutDayId: null, exercises: [{ exerciseId: 'ex-supino', sets: sets(40) }, { exerciseId: 'ex-outro', sets: sets(70, 70) }] }] },
  },
}))
await openSettings(page)
await data.getByLabel('Ficheiro de dados').setInputFiles(clash)
await panel.locator('.backup-summary').waitFor()
await panel.getByRole('button', { name: 'Juntar aos meus dados' }).click()
const refused = panel.getByRole('alert')
await refused.waitFor()
assert(await refused.textContent() === 'Não foi possível juntar: os exercícios “Supino inclinado” e “SUPINO” do ficheiro são ambos o teu “Supino”. Não foi alterado nada.', 'a merge that would make two Exercises of the file one is refused in the open panel, naming them')
assert(JSON.stringify(await raw()) === JSON.stringify(before), 'a refused merge changes no store key')
await page.screenshot({ path: `${SHOTS}/backup-merge-clash.png` })

const plansClash = `${SHOTS}/backup-plans-clash.json`
const filePlans = fixture.stores.workoutPlans
writeFileSync(plansClash, JSON.stringify({ ...fixture, stores: { ...fixture.stores, workoutPlans: { ...filePlans, plans: filePlans.plans.map((p) => ({ ...p, id: 'wp-file' })), activePlanId: 'wp-file' } } }))
await data.getByLabel('Ficheiro de dados').setInputFiles(plansClash)
await panel.locator('.backup-summary').waitFor()
await panel.getByRole('button', { name: 'Juntar aos meus dados' }).click()
await refused.filter({ hasText: 'planos de treino' }).waitFor()
assert(await refused.textContent() === 'Não foi possível juntar: os planos de treino do ficheiro entram em conflito com os teus. Não foi alterado nada.', 'a merge whose Workout Plans reuse a block or day id the user has is refused in the open panel')
assert(JSON.stringify(await raw()) === JSON.stringify(before), 'a merge refused for its plans changes no store key')
await panel.getByRole('button', { name: 'Fechar' }).click()
await panel.waitFor({ state: 'detached' })
assert(await data.getByRole('alert').count() === 0, 'closing the import panel drops its refusal instead of showing it under the buttons')

await data.getByLabel('Ficheiro de dados').setInputFiles(FIXTURE)
await panel.locator('.backup-summary').waitFor()
confirmNext(page, REPLACE_ALL, { accept: false })
await panel.getByRole('button', { name: 'Substituir tudo' }).click()
assert(JSON.stringify(await raw()) === JSON.stringify(before) && await panel.count() === 1, 'Cancelar on the Substituir tudo confirm changes no store key and keeps the panel open')
await refuseWrites(page, { prefixes: Object.values(STORE_ADDRESS).map((key) => `${key}:replaced:`), keys: [], times: null, thenKeys: [] })
await replaceAllButton().click()
const copyRefused = 'Não foi possível guardar uma cópia dos dados atuais antes de os substituir: o armazenamento do navegador não tem espaço. Não foi alterado nada.'
await data.getByRole('alert').filter({ hasText: copyRefused }).waitFor()
assert(JSON.stringify(await raw()) === JSON.stringify(before) && (await copies()).length === 0, 'a replace whose copy of the current data the storage refuses changes nothing')
await allowWrites(page)

await refuseWrites(page, { keys: [STORE_ADDRESS.workoutSessions], times: 1, prefixes: [], thenKeys: [] })
await replaceAllButton().click()
const failedApply = data.getByRole('alert').filter({ hasText: 'Não foi possível guardar os dados: o armazenamento do navegador não tem espaço. Não foi alterado nada.' })
await failedApply.waitFor()
assert(JSON.stringify(await raw()) === JSON.stringify(before), 'a write the storage refuses fails the whole apply, and every store key is as it was before the apply')
assert(await panel.count() === 1 && (await storageFullLine(page).count()) === 1, 'the import panel stays open and the storage-full line shows')
await allowWrites(page)

await clickAndReload(page, replaceAllButton())
const kept = await copies()
assert(Object.values(STORE_ADDRESS).every((key, i) => before[i] === null || kept.some(([k, text]) => k === key && text === before[i])), 'a replace keeps the text of every store it replaced under <key>:replaced:<time>')

await page.evaluate(([key, version]) => {
  for (const day of ['01', '02', '03']) localStorage.setItem(`${key}:replaced:2020-01-${day}T00:00:00.000Z`, `old ${day}`)
  const { exercises } = JSON.parse(localStorage.getItem(key))
  localStorage.setItem(key, JSON.stringify({ version, exercises: [...exercises, { id: 'ex-remada', name: 'Remada' }] }))
}, [STORE_ADDRESS.exercises, EXERCISES_SCHEMA_VERSION])
await openSettings(page)
await data.getByLabel('Ficheiro de dados').setInputFiles(FIXTURE)
await panel.locator('.backup-summary').waitFor()
await clickAndReload(page, replaceAllButton())
const exerciseCopies = (await copies()).filter(([k]) => k === STORE_ADDRESS.exercises).map(([, text]) => text)
assert(exerciseCopies.length === 2 && !exerciseCopies.some((text) => text.startsWith('old ')), `a replace keeps only the two newest copies of each store (got ${JSON.stringify(exerciseCopies)})`)

await loadApp(page, `${URL}#treino/2026-05-01`)
assert(await page.getByRole('heading', { name: 'Upper' }).count() > 0, 'a dated hash opens the imported session')
await page.screenshot({ path: `${SHOTS}/backup-import-session.png`, fullPage: true })

await loadApp(page, URL + '#treino')
await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ version: 99, plans: [] })), STORE_ADDRESS.workoutPlans)
await openSettings(page)
const { file: exported } = await exportBackupFile(page, data)
const skipped = data.getByRole('alert')
await skipped.waitFor()
assert(await skipped.textContent() === 'Não foi possível exportar: planos de treino. Os dados guardados no navegador não se conseguem ler e ficaram de fora do ficheiro.', 'the export names the store it left out')
assert(!('workoutPlans' in exported.stores) && 'workoutSessions' in exported.stores, 'the file leaves out only the store that does not parse')

await failExport(page)
await data.getByRole('button', { name: 'Exportar dados' }).click()
await data.getByText('Não foi possível exportar os dados.').waitFor()
assert(await data.getByRole('alert').textContent() === 'Não foi possível exportar os dados.', 'a failed export shows a message instead of nothing')

noErrors()
await browser.close()
