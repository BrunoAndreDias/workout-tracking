import { chromium } from 'playwright'
import { appUrl, assert, closePicker, createWorkoutPlan, noHorizontalScroll, openFresh, openPage, openPicker, openWorkoutTab, SHOTS, workoutDay } from './_driver.mjs'
const URL = await appUrl()
const W = 390
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, expectErrors: [], today: null })
await openFresh(page, URL + '#treino')
const dialog = page.getByRole('dialog')
const fits = async (where) => assert(await noHorizontalScroll(page, []), `no horizontal scroll at ${W} px (${where})`)

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: null, days: 3 })
const upper = await workoutDay(page, 'Upper')
await page.screenshot({ path: `${SHOTS}/mobile-390-plan.png`, fullPage: true })
await fits('plan')

await openPicker(upper)
const box = await dialog.boundingBox()
assert(box.width === W && box.x === 0, 'the exercise picker is full width')
await page.screenshot({ path: `${SHOTS}/mobile-390-picker.png` })
await fits('exercise picker')
await closePicker(page)

await openWorkoutTab(page, 'Registo')
await page.getByRole('button', { name: 'Começar Upper' }).click()
await page.screenshot({ path: `${SHOTS}/mobile-390-session.png`, fullPage: true })
await fits('session')
const feel = page.getByRole('group', { name: 'No fim do treino' }).getByRole('button')
const oneLine = async () => (await feel.evaluateAll((buttons) => buttons.map((b) => b.getBoundingClientRect().height))).every((h) => h === 44)
assert(await oneLine(), `the five end feel words each fit on one line at ${W} px`)
await page.setViewportSize({ width: 360, height: 800 })
assert(await noHorizontalScroll(page, []) && await oneLine(), 'the end feel row fits on one line at 360 px')
await page.setViewportSize({ width: 320, height: 640 })
assert(await noHorizontalScroll(page, []), 'the end feel row fits at 320 px, its words wrapping')

noErrors()
await browser.close()
