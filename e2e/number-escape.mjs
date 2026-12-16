import { chromium } from 'playwright'
import { appUrl, assert, createWorkoutPlan, openFresh, openPage, openWorkoutTab, reloadApp, synced, workoutDay } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: null })
await openFresh(page, URL + '#treino')

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
const upper = await workoutDay(page, 'Upper')
const sets = upper.getByLabel('Séries de Flat Barbell Bench Press')
const weeks = upper.getByLabel('Semanas de Flat Barbell Bench Press')
const blockWeeks = page.getByLabel('Semanas de Bloco A')
const upperMuscles = page.getByRole('complementary', { name: 'Músculos de Upper' })

await sets.fill('5')
await upperMuscles.getByText('6,5 séries').first().waitFor()
assert(await sets.inputValue() === '5', 'a number saves while typing')
await page.keyboard.press('Escape')
assert(await sets.inputValue() === '3', 'Escape puts back the sets the field had when it took focus')
await upperMuscles.getByText('6,5 séries').waitFor({ state: 'detached' })

await sets.fill('4')
await page.getByRole('heading', { name: 'Blocos' }).click()
await sets.fill('6')
await page.keyboard.press('Escape')
assert(await sets.inputValue() === '4', 'Escape goes back to the value at this focus, not an older one')

await weeks.fill('6')
await page.keyboard.press('Escape')
assert(await weeks.inputValue() === '', 'Escape puts back an empty weeks field')

await blockWeeks.fill('8')
await page.keyboard.press('Escape')
assert(await blockWeeks.inputValue() === '12', 'Escape puts back the block weeks')

await blockWeeks.fill('53')
await weeks.fill('53')
await page.getByRole('heading', { name: 'Blocos' }).click()
assert(await blockWeeks.inputValue() === '12' && await weeks.inputValue() === '', 'weeks over 52 are ignored, so the plan never gets a change it refuses')

await sets.fill('2')
await page.keyboard.press('Escape')
await synced(page)
await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
const upperAgain = await workoutDay(page, 'Upper')
assert(
  await upperAgain.getByLabel('Séries de Flat Barbell Bench Press').inputValue() === '4' &&
    await upperAgain.getByLabel('Semanas de Flat Barbell Bench Press').inputValue() === '' &&
    await page.getByLabel('Semanas de Bloco A').inputValue() === '12',
  'the values Escape put back are the ones stored',
)

noErrors()
await browser.close()
