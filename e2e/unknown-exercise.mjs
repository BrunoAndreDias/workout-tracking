import { chromium } from 'playwright'
import { appUrl, assert, loadApp, mondayWeeksAgo, openFresh, openPage, openWorkoutTab, readServerStore, seedStored, EXERCISES_SCHEMA_VERSION, WORKOUT_SESSIONS_SCHEMA_VERSION, FIXED_TODAY } from './_driver.mjs'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [/Unknown Exercise in the stored workoutSessions/], today: FIXED_TODAY })
await openFresh(page, URL + '#treino')

const date = mondayWeeksAgo(1)
const lift = (exerciseId, kg) => ({ exerciseId, sets: [{ done: true, kg, reps: 5, rir: 2 }] })
const sessions = { version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [{ id: 's1', date, workoutDayId: null, exercises: [lift('x1', 100), lift('x-lost', 40)] }] }
await seedStored(page, URL, {
  exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'x1', name: 'Agachamento' }] },
  workoutSessions: sessions,
})
await loadApp(page, `${URL}#treino/${date}`)
await openWorkoutTab(page, 'Registo')
assert(await page.getByRole('button', { name: 'Treino livre' }).count() === 1, 'sessions that name an Exercise the exercises store lacks load as none: the day offers to start one')
assert(await page.getByText('Exercício desconhecido').count() === 0 && await page.getByRole('group', { name: 'Agachamento' }).count() === 0, 'and show no session, and no unknown name')

const aside = await page.evaluate((prefix) => Object.keys(localStorage).filter((k) => k.startsWith(prefix)).map((k) => localStorage.getItem(k)), `${STORE_ADDRESS.workoutSessions}:unreadable:`)
assert(aside.length === 1 && JSON.parse(aside[0] ?? 'null').sessions[0].id === 's1', 'the sessions text is kept aside under :unreadable:')
assert(JSON.stringify(await readServerStore(page, URL, 'workoutSessions')) === JSON.stringify(sessions), 'and left in place on the server')

noErrors()
await browser.close()
