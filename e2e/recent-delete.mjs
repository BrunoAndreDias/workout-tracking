import { chromium } from 'playwright'
import { addDays, fromIsoDate } from '../src/domain/dates.ts'
import { appUrl, assert, confirmNext, createWorkoutPlan, FIXED_TODAY, longDate, openFresh, openPage, openWorkoutTab, readStored } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { today: FIXED_TODAY, mobile: false, expectErrors: [] })
await openFresh(page, URL + '#treino')

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await openWorkoutTab(page, 'Registo')
await page.getByRole('button', { name: 'Dia anterior' }).click()
await page.locator('.date-stepper h2', { hasText: longDate.format(fromIsoDate(addDays(FIXED_TODAY, -1))) }).waitFor()
await page.getByRole('button', { name: 'Começar Upper' }).click()
await page.getByRole('button', { name: 'Dia seguinte' }).click()

const sessionCount = async () => (await readStored(page)).workoutSessions.sessions.length
const recent = page.getByRole('region', { name: 'Treinos anteriores', exact: true })
const upper = recent.getByRole('group', { name: 'Upper, ontem' })
const QUESTION = 'Eliminar o treino “Upper”?'
assert(await sessionCount() === 1, 'a session logged yesterday is listed in Treinos anteriores')
confirmNext(page, QUESTION, { accept: false })
await upper.getByRole('button', { name: 'Eliminar treino' }).click()
assert(await upper.count() === 1 && await sessionCount() === 1, 'Cancelar keeps the session in Treinos anteriores')
confirmNext(page, QUESTION, { accept: true })
await upper.getByRole('button', { name: 'Eliminar treino' }).click()
await upper.waitFor({ state: 'detached' })
assert(await sessionCount() === 0 && await recent.count() === 0, 'Eliminar treino there deletes the session, and the card goes with the last one')

noErrors()
await browser.close()
