import { chromium } from 'playwright'
import { addDays, fromIsoDate } from '../src/domain/dates.ts'
import { appUrl, assert, confirmNext, createWorkoutPlan, FIXED_TODAY, longDate, openHome, openFresh, openPage, openWorkoutTab, readStored } from './_driver.mjs'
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
assert(await page.getByRole('region', { name: 'Como está o corpo?' }).count() === 0, 'Registo on today shows no Como está o corpo? card')
await openHome(page)

const sessionCount = async () => (await readStored(page)).workoutSessions.sessions.length
const recent = page.getByRole('region', { name: 'Como está o corpo?', exact: true })
const upper = recent.getByRole('group', { name: 'Upper, ontem' })
const QUESTION = 'Eliminar o treino “Upper”?'
assert(await sessionCount() === 1, 'a session logged yesterday is listed in Como está o corpo?')
const toggle = upper.getByRole('button', { name: /Upper/ })
assert(await upper.locator('.recent-meta').textContent() === 'ontem', 'the card has one row for yesterday, with how long ago')
assert(await toggle.getAttribute('aria-expanded') === 'false' && await upper.getByRole('textbox').count() === 0 && await upper.getByRole('button', { name: 'Eliminar treino' }).count() === 0, 'a row with no note for the date starts closed: no fields, no Eliminar treino')
assert(await page.getByRole('region', { name: /^Esta semana · / }).evaluate((el) => el.compareDocumentPosition(document.querySelector('.recent-session')) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0, 'the card sits on Início, below the week')
await toggle.click()
assert(await toggle.getAttribute('aria-expanded') === 'true', 'a tap opens the row in place')
await upper.getByRole('textbox', { name: 'Como está o corpo' }).fill('Ombro dorido')
await toggle.click()
assert(await toggle.getAttribute('aria-expanded') === 'false' && await toggle.locator('.notes-dot').count() === 1, 'a second tap closes the row, and a dot shows that it holds a note')
await page.reload()
assert(await toggle.getAttribute('aria-expanded') === 'true', 'a row with a note for the date starts open')
confirmNext(page, QUESTION, { accept: false })
await upper.getByRole('button', { name: 'Eliminar treino' }).click()
assert(await upper.count() === 1 && await sessionCount() === 1, 'Cancelar keeps the session in Como está o corpo?')
confirmNext(page, QUESTION, { accept: true })
await upper.getByRole('button', { name: 'Eliminar treino' }).click()
await upper.waitFor({ state: 'detached' })
assert(await sessionCount() === 0 && await recent.count() === 0, 'Eliminar treino there deletes the session, and the card goes with the last one')

noErrors()
await browser.close()
