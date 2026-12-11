import { chromium } from 'playwright'
import { addExercise, addPlannedCardio, appUrl, assert, createWorkoutPlan, openAddChoice, openFresh, openPage, openWorkoutTab, readStored, reloadApp, workoutDay } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: null })
await openFresh(page, URL)

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
const rowNames = (day) => day.locator('.planned-name').allTextContents()
const minutes = (day) => day.getByRole('textbox', { name: 'Minutos de cardio' })
const storedPush = async () => (await readStored(page)).workoutPlans.plans[0].blocks[0].days[0]

let push = await workoutDay(page, 'Push')
assert(await push.locator('.planned-cardio').count() === 0, 'a new plan’s day has no Cardio')
await openAddChoice(push)
assert(await push.getByRole('button', { name: 'Exercício', exact: true }).count() === 1 && await push.getByRole('button', { name: 'Cardio', exact: true }).count() === 1, 'Adicionar offers Exercício and Cardio')

await addPlannedCardio(push, 25)
assert((await rowNames(push)).at(-1) === 'Cardio' && await minutes(push).inputValue() === '25', 'the Cardio row comes after the rows already there, at its minutes')
await openAddChoice(push)
assert(await push.getByRole('button', { name: 'Cardio', exact: true }).count() === 0, 'the Cardio choice is gone while the day has one')

await addExercise(push, 'Cable Flyes')
assert((await rowNames(push)).slice(-2).join('|') === 'Cardio|Cable Flyes', 'an Exercise added later goes after the Cardio')
await push.getByRole('button', { name: 'Remover Flat Barbell Bench Press de Push' }).click()
assert((await rowNames(push)).slice(-2).join('|') === 'Cardio|Cable Flyes', 'the Cardio keeps its place when a row above it goes')

for (const typed of ['0', '']) {
  await minutes(push).fill(typed)
  await minutes(push).press('Enter')
  await minutes(push).blur()
  assert((await storedPush()).cardio.minutes === 25, `typing "${typed}" keeps the planned minutes`)
}
await minutes(push).fill('90')
await minutes(push).press('Enter')
assert((await storedPush()).cardio.minutes === 90, 'any whole number of minutes is kept')

await page.getByRole('region', { name: 'Blocos' }).getByRole('button', { name: 'Novo bloco', exact: true }).click()
const copy = await workoutDay(page, 'Push')
assert(await minutes(copy).inputValue() === '90', 'a copied block carries the day’s Cardio')

await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
push = await workoutDay(page, 'Push')
assert(await minutes(push).inputValue() === '90', 'the Cardio survives a reload')
await push.getByRole('button', { name: 'Remover cardio de Push' }).click()
assert(await push.locator('.planned-cardio').count() === 0 && !('cardio' in (await storedPush())), 'removing the Cardio leaves the day without one')
await openAddChoice(push)
assert(await push.getByRole('button', { name: 'Cardio', exact: true }).count() === 1, 'and Cardio can be added again')

noErrors()
await browser.close()
