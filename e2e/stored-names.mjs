import { chromium } from 'playwright'
import { appUrl, assert, openFresh, openPage, openWorkoutTab, reloadApp, seedStored, EQUIPMENT_SCHEMA_VERSION, EXERCISES_SCHEMA_VERSION, WORKOUT_PLANS_SCHEMA_VERSION, REAL_CLOCK } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: REAL_CLOCK })
await openFresh(page, URL + '#treino')

const row = (exerciseId) => ({ exerciseId, role: 'main', sets: 3, reps: { min: 8, max: 10 } })
const runs = ['e1', 'e2', 'e3'].map((exerciseId) => ({ exerciseId, weeks: null, since: '2026-11-30' }))
const days = [{ id: 'd1', name: 'Push', exercises: [row('e1'), row('e2'), row('e3')] }, { id: 'd2', name: 'Pull', exercises: [] }, { id: 'd3', name: 'Pernas', exercises: [] }]
const exercises = { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e1', name: '  ' }, { id: 'e2', name: ' Supino ' }, { id: 'e3', name: 'supino' }] }
const equipment = { version: EQUIPMENT_SCHEMA_VERSION, custom: [{ id: 'mat:x', name: ' ' }, { id: 'mat:y', name: 'barra' }], gyms: [{ id: 'g1', name: ' Casa ', has: ['mat:x'] }, { id: 'g2', name: '', has: [] }], activeGymId: 'g1', needs: {} }
await seedStored(page, URL, {
  exercises,
  workoutPlans: { version: WORKOUT_PLANS_SCHEMA_VERSION, plans: [{ id: 'p1', name: 'Força', split: 'ulf', blocks: [{ id: 'b1', name: 'Bloco A', weeks: 4, lightEvery: null, days, runs }], start: null }], activePlanId: 'p1' },
  equipment,
})
await reloadApp(page)

await openWorkoutTab(page, 'Plano de treino')
const names = await page.getByRole('region', { name: 'Push', exact: true }).locator('.planned-name').allTextContents()
assert(JSON.stringify(names) === JSON.stringify(['Exercício 1', 'Supino', 'supino (2)']), `Exercise names read trimmed, blank as the default and a clash with a suffix (${names})`)

await openWorkoutTab(page, 'Material')
const gyms = await page.getByRole('group', { name: 'Local ativo' }).getByRole('button').allTextContents()
assert(JSON.stringify(gyms) === JSON.stringify(['Casa', 'Local 2']), `Local names read trimmed and blank as the default (${gyms})`)
const own = await page.getByRole('region', { name: 'O teu material' }).locator('.own-row').allTextContents()
assert(own.some((t) => t.includes('Material 1')) && own.some((t) => t.includes('barra (2)')), `own Material reads blank as the default and a clash with built-in material with a suffix (${own})`)

await page.getByLabel('Nome do novo local').fill('Ginásio')
await page.getByRole('button', { name: 'Adicionar local' }).click()
const kept = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('workout-tracking:equipment:repaired:')).map((k) => JSON.parse(localStorage.getItem(k) ?? 'null')))
assert(kept.length === 1 && JSON.stringify(kept[0].gyms) === JSON.stringify(equipment.gyms), 'the first save after the repair keeps the stored Material text aside')

noErrors()
await browser.close()
