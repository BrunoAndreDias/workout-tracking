import { chromium } from 'playwright'
import { appUrl, assert, createWorkoutPlan, openFresh, openPage, openPlanned, openWorkoutTab, reloadApp, synced, workoutDay, REAL_CLOCK } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: REAL_CLOCK })
await openFresh(page, URL + '#treino')

const BENCH = 'Flat Barbell Bench Press'
await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
const upper = await workoutDay(page, 'Upper')
const blockWeeks = page.getByLabel('Semanas de Bloco A')
const upperMuscles = page.getByRole('complementary', { name: 'Músculos de Upper' })

const panel = await openPlanned(upper, BENCH)
const sets = panel.getByLabel(`Séries de ${BENCH}`)
const weeks = panel.getByLabel(`Semanas de ${BENCH}`)

await sets.fill('5')
await upperMuscles.getByText('6,5 séries').first().waitFor()
assert(await sets.inputValue() === '5', 'a number saves while typing')
await page.keyboard.press('Escape')
assert(await sets.inputValue() === '3' && await panel.isVisible(), 'Escape puts back the sets the field had when it took focus, and the panel stays open')
await upperMuscles.getByText('6,5 séries').waitFor({ state: 'detached' })

await sets.fill('4')
await panel.getByRole('heading', { name: BENCH }).click()
await sets.fill('6')
await page.keyboard.press('Escape')
assert(await sets.inputValue() === '4', 'Escape goes back to the value at this focus, not an older one')

await weeks.fill('6')
await page.keyboard.press('Escape')
assert(await weeks.inputValue() === '', 'Escape puts back an empty weeks field')

await weeks.fill('53')
await panel.getByRole('heading', { name: BENCH }).click()
assert(await weeks.inputValue() === '', 'weeks over 52 are ignored, so the plan never gets a change it refuses')
await weeks.focus()
await weeks.pressSequentially('53')
await panel.getByRole('heading', { name: BENCH }).click()
assert(await weeks.inputValue() === '', 'typing 53 key by key does not keep the 5 it passed through')

await sets.focus()
await page.keyboard.press('Escape')
await panel.waitFor({ state: 'detached' })
assert(true, 'a second Escape, with nothing to put back, closes the panel')

await blockWeeks.fill('8')
await page.keyboard.press('Escape')
assert(await blockWeeks.inputValue() === '12', 'Escape puts back the block weeks')
await blockWeeks.fill('53')
await page.getByRole('heading', { name: 'Blocos' }).click()
assert(await blockWeeks.inputValue() === '12', 'block weeks over 52 are ignored')
await blockWeeks.focus()
await blockWeeks.pressSequentially('53')
await page.getByRole('heading', { name: 'Blocos' }).click()
assert(await blockWeeks.inputValue() === '12', 'typing 53 key by key puts back the block weeks, not the 5 it passed through')

await synced(page)
await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
const again = await openPlanned(await workoutDay(page, 'Upper'), BENCH)
assert(
  await again.getByLabel(`Séries de ${BENCH}`).inputValue() === '4' &&
    await again.getByLabel(`Semanas de ${BENCH}`).inputValue() === '' &&
    await page.getByLabel('Semanas de Bloco A').inputValue() === '12',
  'the values Escape put back are the ones stored',
)

noErrors()
await browser.close()
