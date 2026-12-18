import { chromium } from 'playwright'
import { addDays } from '../src/domain/dates.ts'
import { addPlannedCardio, appUrl, assert, createWorkoutPlan, FIXED_TODAY, leaveFocus, logCardio, longDate, openAddChoice, openFinish, openFresh, openPage, openWorkoutTab, readStored, reloadApp, SHOTS, workoutDay } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, today: FIXED_TODAY, expectErrors: [] })
await openFresh(page, URL + '#treino')

const mixedOn = addDays(FIXED_TODAY, -4)
const cardioOn = addDays(FIXED_TODAY, -3)
const pendingOn = addDays(FIXED_TODAY, -2)
const zeroOn = addDays(FIXED_TODAY, -1)
const dayLabel = (iso) => longDate.format(new Date(`${iso}T12:00:00`))
const stepper = page.getByRole('region', { name: 'Data do treino' })
const dialog = page.getByRole('dialog')
const cell = (iso) => dialog.getByRole('button', { name: new RegExp(`^${dayLabel(iso)}(,|$)`) })
const goBack = async (days) => {
  for (let i = 0; i < days; i++) await stepper.getByRole('button', { name: 'Dia anterior' }).click()
}
const blankWithCardio = async () => {
  await page.getByRole('button', { name: 'Treino livre', exact: true }).click()
  const livre = page.getByRole('region', { name: 'Treino livre', exact: true })
  await openAddChoice(livre)
  await livre.getByRole('button', { name: 'Cardio', exact: true }).click()
  return livre
}

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await addPlannedCardio(await workoutDay(page, 'Upper'), 25)
await openWorkoutTab(page, 'Registo')

await goBack(4)
await page.getByRole('button', { name: 'Começar Upper' }).click()
const upper = page.getByRole('region', { name: 'Upper', exact: true })
await upper.getByRole('group', { name: 'Flat Barbell Bench Press' }).getByLabel('Repetições da série 1').fill('8')
await upper.getByRole('button', { name: 'Série 1 de Flat Barbell Bench Press feita' }).click()
await logCardio(upper, 30)
await openFinish(page)
assert(await page.getByText('Cardio feito: 30 min').count() === 1, 'the mixed session logs its Cardio at the edited minutes on its finish screen')
await leaveFocus(page)

await stepper.getByRole('button', { name: 'Dia seguinte' }).click()
await logCardio(await blankWithCardio(), 20)
await leaveFocus(page)

await stepper.getByRole('button', { name: 'Dia seguinte' }).click()
const pendingSession = await blankWithCardio()
await pendingSession.getByRole('textbox', { name: 'Minutos de cardio' }).fill('40')
await pendingSession.getByRole('textbox', { name: 'Minutos de cardio' }).press('Enter')
await leaveFocus(page)

await stepper.getByRole('button', { name: 'Dia seguinte' }).click()
await logCardio(await blankWithCardio(), 0)
await leaveFocus(page)
await stepper.getByRole('button', { name: 'Voltar a hoje' }).click()
await reloadApp(page)

const sessions = (await readStored(page)).workoutSessions.sessions
assert(sessions.map((s) => `${s.date} ${s.cardio.done} ${s.cardio.minutes}`).join('|') === `${mixedOn} true 30|${cardioOn} true 20|${pendingOn} false 40|${zeroOn} true 0`, 'each session stores its Cardio as logged')

await stepper.getByRole('button', { name: /abrir calendário$/ }).click()
await dialog.waitFor()
await page.screenshot({ path: `${SHOTS}/cardio-calendar.png` })
assert(await cell(mixedOn).getAttribute('aria-label') === `${dayLabel(mixedOn)}, Upper`, 'a mixed session reads as its Workout Day')
assert(await cell(mixedOn).locator('.calendar-mark').textContent() === 'Upper', 'the mixed date is marked with its Workout Day')
assert(await cell(cardioOn).getAttribute('aria-label') === `${dayLabel(cardioOn)}, Cardio`, 'a cardio-only session reads Cardio')
assert(await cell(cardioOn).locator('.calendar-mark').textContent() === 'Cardio', 'the cardio-only date is marked Cardio')
assert(await cell(pendingOn).getAttribute('aria-label') === dayLabel(pendingOn) && await cell(pendingOn).locator('.calendar-mark').count() === 0, 'a pending Cardio marks nothing')
assert(await cell(zeroOn).getAttribute('aria-label') === dayLabel(zeroOn) && await cell(zeroOn).locator('.calendar-mark').count() === 0, 'a done Cardio of 0 minutes marks nothing')
const listed = await dialog.locator('.calendar-sessions li').allTextContents()
assert(listed.length === 2 && listed[0].endsWith('Upper') && listed[1].endsWith('Cardio'), `the month lists the mixed and the cardio-only session (got ${listed.join(' | ')})`)

noErrors()
await browser.close()
