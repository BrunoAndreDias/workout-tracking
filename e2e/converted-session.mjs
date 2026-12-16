import { chromium } from 'playwright'
import { addDays } from '../src/domain/dates.ts'
import { appUrl, assert, EXERCISES_SCHEMA_VERSION, FIXED_TODAY, loadApp, longDate, openFresh, openPage, openWorkoutTab, seedStored, WORKOUT_SESSIONS_SCHEMA_VERSION } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, today: FIXED_TODAY, expectErrors: [] })
await openFresh(page, URL + '#treino')

const V6_PLANS = 6
const logged = addDays(FIXED_TODAY, -2)
const row = (exerciseId) => ({ exerciseId, role: 'main', sets: 3, reps: { min: 6, max: 8 } })
const days = [{ id: 'd-push', name: 'Push', exercises: [row('bench')] }, { id: 'd-pull', name: 'Pull', exercises: [] }, { id: 'd-full', name: 'Full body', exercises: [] }]
await seedStored(page, URL, {
  exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'bench', name: 'Flat Barbell Bench Press' }] },
  workoutPlans: { version: V6_PLANS, plans: [{ id: 'p1', name: 'Força', split: 'ppf', blocks: [{ id: 'b1', name: 'Bloco A', weeks: 8, light: false, days, runs: [{ exerciseId: 'bench', weeks: null, since: '2026-01-05' }] }], start: null }], activePlanId: 'p1' },
  workoutSessions: { version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [{ id: 's1', date: logged, workoutDayId: 'd-push', dayName: 'Push', exercises: [{ exerciseId: 'bench', sets: [{ done: true, kg: 60, reps: 8, rir: 2 }] }] }] },
})
await loadApp(page, `${URL}#treino/${logged}`)

assert(await page.getByRole('region', { name: 'Push', exact: true }).count() === 1, 'a session logged on Push still reads Push in Registo after its plan converts')
await openWorkoutTab(page, 'Plano de treino')
assert((await page.getByRole('navigation', { name: 'Dias de Bloco A' }).getByRole('button').allTextContents()).join('|') === 'Upper|Lower|Full body', 'while the plan’s day is now Upper')

await openWorkoutTab(page, 'Registo')
await page.getByRole('region', { name: 'Data do treino' }).getByRole('button', { name: /abrir calendário$/ }).click()
const dialog = page.getByRole('dialog')
const cell = dialog.getByRole('button', { name: new RegExp(`^${longDate.format(new Date(`${logged}T12:00:00`))},`) })
assert((await cell.getAttribute('aria-label')).endsWith(', Push') && (await cell.locator('.calendar-mark').textContent()) === 'Push', 'the calendar marks and names the date Push')
const listed = await dialog.getByRole('region', { name: /^Treinos de / }).getByRole('button').allTextContents()
assert(listed.length === 1 && listed[0].endsWith('Push'), `and the month lists it as Push (got ${listed.join(' | ')})`)

noErrors()
await browser.close()
