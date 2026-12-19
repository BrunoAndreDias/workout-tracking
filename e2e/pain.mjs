import { chromium } from 'playwright'
import { addDays, fromIsoDate } from '../src/domain/dates.ts'
import { appUrl, assert, confirmNext, createWorkoutPlan, FIXED_TODAY, closeSheet, liftTarget, loadApp, longDate, noHorizontalScroll, openFresh, openLift, openPage, openSessionCard, openSheet, openWorkoutTab, readStored, reloadApp, removeSessionExercise, SHOTS, skipRest, startDay, WORKOUT_SESSIONS_SCHEMA_VERSION, workoutDay } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { today: FIXED_TODAY, mobile: true, expectErrors: [] })
await openFresh(page, URL + '#treino')

const BENCH = 'Flat Barbell Bench Press'
const STOP = 'Dor acima de 5: pára este exercício.'
const session = page.getByRole('region', { name: 'Upper', exact: true })
const bench = session.getByRole('group', { name: BENCH })
const sheet = page.getByRole('dialog', { name: BENCH, exact: true })
const painRow = sheet.getByRole('group', { name: 'Dor', exact: true })
const painButton = (score) => painRow.getByRole('button', { name: String(score), exact: true })
const painPicked = async () => (await painRow.getByRole('button', { pressed: true }).allTextContents()).join()
async function pickPain(score) {
  await openSheet(session, BENCH)
  await painButton(score).click()
}
const notice = page.getByRole('region', { name: 'Exercícios a rever' })
async function benchStored(date) {
  const stored = await readStored(page)
  const id = stored.exercises.exercises.find((e) => e.name === BENCH).id
  return stored.workoutSessions.sessions.find((s) => s.date === date).exercises.find((e) => e.exerciseId === id)
}

async function goTo(daysBefore) {
  const date = addDays(FIXED_TODAY, -daysBefore)
  await loadApp(page, `${URL}#treino/${date}`)
  await page.locator('.date-stepper h2', { hasText: longDate.format(fromIsoDate(date)) }).waitFor()
  return date
}

const benchKgs = async (date) => (await benchStored(date)).sets.map((s) => s.kg)

async function doBench(kg) {
  await openLift(session, BENCH)
  const count = await session.locator('.seg').count()
  for (let i = 1; i <= count; i++) {
    if (kg !== null) await bench.getByLabel(`Kg da série ${i} de ${BENCH}`).fill(kg)
    await bench.getByLabel(`Repetições da série ${i} de ${BENCH}`).fill('8')
    await page.getByRole('button', { name: `Série ${i} feita`, exact: true }).click()
    await skipRest(page)
  }
}

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await openWorkoutTab(page, 'Registo')

const first = await goTo(3)
await page.getByRole('button', { name: 'Começar Upper' }).click()
const dots = bench.getByRole('button', { name: `Mais opções de ${BENCH}`, exact: true })
assert(await dots.count() === 1 && (await bench.getByRole('button', { name: /^(Série|Nota|RIR|Dor)\b/ }).count()) === 0, 'below 900 px the current Exercise shows one ⋯ and no Série, Nota, RIR or Dor button')
const name = await bench.locator('.focus-card-name').boundingBox()
const dotsBox = await dots.boundingBox()
assert(name.height < 30 && dotsBox.x > name.x + name.width - 1 && dotsBox.y < name.y + name.height && dotsBox.y + dotsBox.height > name.y, `at 390 px the long name keeps one line, and the ⋯ sits beside it (name ${name.height} px tall)`)
assert(await noHorizontalScroll(page, []), 'the focus view has no horizontal scroll at 390 px')

await dots.click()
assert(await painRow.getByRole('button').allTextContents().then((t) => t.join(' ')) === '0 1 2 3 4 5 6 7 8 9 10', 'the Dor row of the sheet holds 0 to 10')
assert(await painRow.locator('.score-alarm').allTextContents().then((t) => t.join(' ')) === '6 7 8 9 10', 'and marks the scores above 5')
assert(await painPicked() === '' && await sheet.getByText(STOP).count() === 0, 'with no score nothing is picked and there is no stop line')
const targets = await sheet.getByRole('button').evaluateAll((els) => els.filter((e) => e.closest('.exercise-sheet')).map((e) => ({ text: e.textContent, ...e.getBoundingClientRect().toJSON() })))
assert(targets.every((t) => t.width >= 44 && t.height >= 44), `every tap target of the sheet is 44 × 44 px or more (small: ${targets.filter((t) => t.width < 44 || t.height < 44).map((t) => t.text).join(', ')})`)
assert(await noHorizontalScroll(page, ['dialog .panel-body']), 'the sheet has no horizontal scroll at 390 px')

await painButton(6).click()
assert(await painPicked() === '6' && await sheet.getByText(STOP).isVisible(), 'picking 6 before any set shows the score and the stop line')
await page.screenshot({ path: `${SHOTS}/pain-stop-mobile.png` })
await closeSheet(session, BENCH)
assert(await dots.evaluate((el) => el === document.activeElement), 'Escape closes the sheet and focus returns to the ⋯')
assert(await bench.getByText(STOP).isVisible(), 'and the card behind reads the stop line too')
await page.screenshot({ path: `${SHOTS}/pain-stop-card-mobile.png`, fullPage: true })
await doBench('60')
await reloadApp(page)
assert(await session.locator('.queue-row-done', { hasText: BENCH }).count() === 1, 'after a reload the finished Exercise is under Feitos')
await openLift(session, BENCH)
assert(await painPicked() === '6' && await sheet.getByText(STOP).isVisible(), 'the score and the stop line stay after a reload')
assert((await readStored(page)).workoutSessions.version === WORKOUT_SESSIONS_SCHEMA_VERSION && (await benchStored(first)).pain === 6, 'the score is stored as 6 on the Exercise, at the current version')
await painButton(6).click()
assert(await painPicked() === '' && await sheet.getByText(STOP).count() === 0, 'a tap on the picked score clears it, and the stop line goes')
await reloadApp(page)
await openLift(session, BENCH)
assert(await painPicked() === '', 'the cleared score stays cleared after a reload')
await painButton(6).click()
await closeSheet(session, BENCH)

const second = await goTo(2)
await startDay(page, 'Upper')
assert((await benchKgs(second)).every((kg) => kg === 60), `the next session holds 60 kg instead of 62,5 kg (got ${(await benchKgs(second)).join(', ')})`)
const held = await liftTarget(session, BENCH)
assert(await bench.getByLabel(`Kg da série 1 de ${BENCH}`).inputValue() === '60' && await bench.getByLabel(`Repetições da série 1 de ${BENCH}`).inputValue() === '8' && held.badge === 'Dor' && held.change === 'Dor 6 no último treino: mantém 60 kg × 8', `and its figures read 60 kg × 8 with the badge Dor, its reason naming the pain (got ${JSON.stringify(held)})`)
await pickPain(7)
await closeSheet(session, BENCH)
await doBench(null)

await openWorkoutTab(page, 'Plano de treino')
const upper = await workoutDay(page, 'Upper')
const benchRow = upper.locator('.planned', { has: page.locator('.planned-name', { hasText: BENCH }) })
assert(await benchRow.locator('.pain-flag').textContent() === 'Dor', 'the plan row of the Exercise reads Dor')
await openWorkoutTab(page, 'Registo')

const todayDate = await goTo(0)
await notice.waitFor()
assert(await notice.locator('.run-row > span:first-child').allTextContents().then((rows) => rows.join('|')) === `${BENCH} · Dor em 2 treinos seguidos`, 'two sessions in a row above 5 put the Principal on Exercícios a rever, mid-block')
assert(await notice.getByRole('button', { name: `Trocar ${BENCH} pela dor` }).count() === 1 && await notice.getByRole('button', { name: /^Manter/ }).count() === 0, 'with Trocar, even for a Principal, and no Manter')
await page.screenshot({ path: `${SHOTS}/pain-review-mobile.png`, fullPage: true })
await notice.getByRole('button', { name: `Baixar carga de ${BENCH}` }).click()
assert(await notice.count() === 0, 'Baixar carga takes the row away')
await startDay(page, 'Upper')
assert((await benchKgs(todayDate)).every((kg) => kg === 57.5), `and the next session starts one step lower (got ${(await benchKgs(todayDate)).join(', ')})`)
await pickPain(3)
assert(await painPicked() === '3' && await sheet.getByText(STOP).count() === 0, 'a score of 5 or less shows no stop line')
confirmNext(page, `Remover “${BENCH}”? Perdes a dor registada (3).`, { accept: false })
await removeSessionExercise(session, BENCH)
assert(await bench.count() === 1, 'removing an Exercise with a score asks first from its ⋯ menu, naming the pain but not its pending prefilled sets, and cancelling keeps it')
await openWorkoutTab(page, 'Plano de treino')
assert(await benchRow.locator('.pain-flag').count() === 0, 'and the plan row drops Dor')
await openWorkoutTab(page, 'Registo')

await goTo(2)
await openSessionCard(page, 'Upper')
await openLift(session, BENCH)
await painButton(7).click()
await painButton(7).click()
await closeSheet(session, BENCH)
assert((await benchStored(addDays(FIXED_TODAY, -2))).lowerLoad === undefined, 'clearing a score drops its lower-load mark, so pain 6 then 7 stands again')
await goTo(1)
assert(await notice.count() === 0, 'an empty date between the two painful sessions and today, whose score is 3, lists no pain row: pain is judged as of today')

noErrors()
await browser.close()
