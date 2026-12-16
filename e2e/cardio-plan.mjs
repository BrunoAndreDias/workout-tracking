import { chromium } from 'playwright'
import { addExercise, addPlannedCardio, appUrl, assert, createWorkoutPlan, openAddChoice, openFresh, openPage, openWorkoutTab, readStored, reloadApp, workoutDay } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: null })
await openFresh(page, URL + '#treino')

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
const rowNames = (day) => day.locator('.planned-name').allTextContents()
const minutes = (day) => day.getByRole('textbox', { name: 'Minutos de cardio' })
const storedUpper = async () => (await readStored(page)).workoutPlans.plans[0].blocks[0].days[0]

let upper = await workoutDay(page, 'Upper')
assert(await upper.locator('.planned-cardio').count() === 0, 'a new plan’s day has no Cardio')
await openAddChoice(upper)
assert(await upper.getByRole('button', { name: 'Exercício', exact: true }).count() === 1 && await upper.getByRole('button', { name: 'Cardio', exact: true }).count() === 1, 'Adicionar offers Exercício and Cardio')

await addPlannedCardio(upper, 25)
assert((await rowNames(upper)).at(-1) === 'Cardio' && await minutes(upper).inputValue() === '25', 'the Cardio row comes after the rows already there, at its minutes')
await openAddChoice(upper)
assert(await upper.getByRole('button', { name: 'Cardio', exact: true }).count() === 0, 'the Cardio choice is gone while the day has one')

await addExercise(upper, 'Cable Flyes')
assert((await rowNames(upper)).slice(-2).join('|') === 'Cardio|Cable Flyes', 'an Exercise added later goes after the Cardio')
await upper.getByRole('button', { name: 'Remover Flat Barbell Bench Press de Upper' }).click()
assert((await rowNames(upper)).slice(-2).join('|') === 'Cardio|Cable Flyes', 'the Cardio keeps its place when a row above it goes')

for (const typed of ['0', '']) {
  await minutes(upper).fill(typed)
  await minutes(upper).press('Enter')
  await minutes(upper).blur()
  assert((await storedUpper()).cardio.minutes === 25, `typing "${typed}" keeps the planned minutes`)
}
await minutes(upper).fill('90')
await minutes(upper).press('Enter')
assert((await storedUpper()).cardio.minutes === 90, 'any whole number of minutes is kept')

await page.getByRole('region', { name: 'Blocos' }).getByRole('button', { name: 'Novo bloco', exact: true }).click()
const copy = await workoutDay(page, 'Upper')
assert(await minutes(copy).inputValue() === '90', 'a copied block carries the day’s Cardio')

await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
upper = await workoutDay(page, 'Upper')
assert(await minutes(upper).inputValue() === '90', 'the Cardio survives a reload')
await upper.getByRole('button', { name: 'Remover cardio de Upper' }).click()
assert(await upper.locator('.planned-cardio').count() === 0 && !('cardio' in (await storedUpper())), 'removing the Cardio leaves the day without one')
await openAddChoice(upper)
assert(await upper.getByRole('button', { name: 'Cardio', exact: true }).count() === 1, 'and Cardio can be added again')

noErrors()
await browser.close()
