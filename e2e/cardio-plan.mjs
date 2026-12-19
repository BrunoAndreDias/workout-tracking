import { chromium } from 'playwright'
import { addExercise, addPlannedCardio, appUrl, assert, closePlanned, createWorkoutPlan, openAddChoice, openFresh, openPage, openPlanned, openWorkoutTab, readStored, reloadApp, removePlanned, workoutDay, REAL_CLOCK } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: REAL_CLOCK })
await openFresh(page, URL + '#treino')

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
const rowNames = (day) => day.locator('.planned-name').allTextContents()
const minutes = (day) => day.locator('.planned-cardio .planned-figure').textContent()
const storedUpper = async () => (await readStored(page)).workoutPlans.plans[0].blocks[0].days[0]

let upper = await workoutDay(page, 'Upper')
assert(await upper.locator('.planned-cardio').count() === 0, 'a new plan’s day has no Cardio')
await openAddChoice(upper)
assert(await upper.getByRole('button', { name: 'Exercício', exact: true }).count() === 1 && await upper.getByRole('button', { name: 'Cardio', exact: true }).count() === 1, 'Adicionar offers Exercício and Cardio')

await addPlannedCardio(upper, 25)
assert((await rowNames(upper)).at(-1) === 'Cardio' && await minutes(upper) === '25 min', 'the Cardio row comes after the rows already there, at its minutes')
await openAddChoice(upper)
assert(await upper.getByRole('button', { name: 'Cardio', exact: true }).count() === 0, 'the Cardio choice is gone while the day has one')

await addExercise(upper, 'Cable Flyes')
assert((await rowNames(upper)).slice(-2).join('|') === 'Cardio|Cable Flyes', 'an Exercise added later goes after the Cardio')
await removePlanned(upper, 'Flat Barbell Bench Press')
assert((await rowNames(upper)).slice(-2).join('|') === 'Cardio|Cable Flyes', 'the Cardio keeps its place when a row above it goes')

const cardioPanel = await openPlanned(upper, 'Cardio')
const field = cardioPanel.getByRole('textbox', { name: 'Minutos de cardio' })
for (const typed of ['0', '']) {
  await field.fill(typed)
  await field.press('Enter')
  await field.blur()
  assert((await storedUpper()).cardio.minutes === 25, `typing "${typed}" keeps the planned minutes`)
}
await field.fill('90')
assert((await storedUpper()).cardio.minutes === 90 && await minutes(upper) === '90 min', 'any whole number of minutes is kept, and the row follows')
await cardioPanel.getByRole('button', { name: 'Menos minutos', exact: true }).click()
await cardioPanel.getByRole('button', { name: 'Mais minutos', exact: true }).click()
await cardioPanel.getByRole('button', { name: 'Mais minutos', exact: true }).click()
assert((await storedUpper()).cardio.minutes === 91, 'the − and + buttons step the minutes by one')
await field.fill('90')
await closePlanned(cardioPanel)

await page.getByRole('region', { name: 'Blocos' }).getByRole('button', { name: 'Novo bloco', exact: true }).click()
const copy = await workoutDay(page, 'Upper')
assert(await minutes(copy) === '90 min', 'a copied block carries the day’s Cardio')

await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
upper = await workoutDay(page, 'Upper')
assert(await minutes(upper) === '90 min', 'the Cardio survives a reload')
await removePlanned(upper, 'Cardio')
assert(await upper.locator('.planned-cardio').count() === 0 && !('cardio' in (await storedUpper())), 'removing the Cardio leaves the day without one')
await openAddChoice(upper)
assert(await upper.getByRole('button', { name: 'Cardio', exact: true }).count() === 1, 'and Cardio can be added again')

noErrors()
await browser.close()
