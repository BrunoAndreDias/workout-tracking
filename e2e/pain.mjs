import { chromium } from 'playwright'
import { addDays, fromIsoDate } from '../src/domain/dates.ts'
import { appUrl, assert, confirmNext, createWorkoutPlan, FIXED_TODAY, liftTarget, loadApp, longDate, noHorizontalScroll, openFresh, openLift, openPage, openSessionCard, openWorkoutTab, readStored, reloadApp, removeSessionExercise, SHOTS, skipRest, startDay, WORKOUT_SESSIONS_SCHEMA_VERSION, workoutDay } from './_driver.mjs'
import { pressRir, rollPain } from './_dial.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { today: FIXED_TODAY, mobile: true, expectErrors: [] })
await openFresh(page, URL + '#treino')

const BENCH = 'Flat Barbell Bench Press'
const STOP = 'Dor acima de 5: pára este exercício.'
const session = page.getByRole('region', { name: 'Upper', exact: true })
const bench = session.getByRole('group', { name: BENCH })
const painButton = bench.getByRole('button', { name: `Dor de ${BENCH}` })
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
assert(await painButton.textContent() === 'Dor' && await bench.getByText(STOP).count() === 0, 'an open Exercise shows an empty Dor button beside its RIR one')
const name = await bench.locator('.focus-card-name').boundingBox()
const foot = await bench.locator('.lift-foot').boundingBox()
const pain = await painButton.boundingBox()
assert(name.height < 30 && pain.y > foot.y - 1 && pain.y + pain.height < foot.y + foot.height + 1, `at 390 px the long name keeps one line, and the Dor pill sits in the Exercise’s foot (name ${name.height} px tall)`)
assert(await noHorizontalScroll(page, []), 'the focus view has no horizontal scroll at 390 px')

let items = []
let heldStill = null
await pressRir(page, painButton, async () => {
  heldStill = { centre: await page.locator('.dial .dial-value').textContent(), chosen: await page.locator('.dial .chosen').count() }
  items =await page.locator('.dial .dial-item').evaluateAll((els) => els.map((e) => ({ text: e.textContent, alarm: e.classList.contains('dial-alarm'), ...e.getBoundingClientRect().toJSON() })))
  await page.screenshot({ path: `${SHOTS}/pain-dial-mobile.png` })
})
assert(items.map((i) => i.text).join(' ') === '0 1 2 3 4 5 6 7 8 9 10 — nenhuma', `the pain dial holds 0 to 10 and the clear item (got ${items.map((i) => i.text).join(' ')})`)
assert(items.filter((i) => i.alarm).map((i) => i.text).join(' ') === '6 7 8 9 10', 'and marks the scores above 5')
const apart = (a, b) => {
  const round = (i) => i.text !== '— nenhuma'
  if (!round(a) && !round(b)) return true
  if (round(a) && round(b)) return Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) - (a.width + b.width) / 2 >= 6
  return a.left >= b.right + 6 || b.left >= a.right + 6 || a.top >= b.bottom + 6 || b.top >= a.bottom + 6
}
const overlaps = items.flatMap((a, i) => items.slice(i + 1).filter((b) => !apart(a, b)).map((b) => `${a.text}/${b.text}`))
assert(overlaps.length === 0, `every dial item sits at least 6 px from the next (overlapping: ${overlaps.join(', ')})`)
assert(items.every((i) => i.left >= 0 && i.right <= 390), 'and the whole dial stays on the phone screen')
assert(heldStill.centre === '' && heldStill.chosen === 0, `held still with no score, the dial shows no value and picks no item (got ${JSON.stringify(heldStill)})`)
assert(await painButton.textContent() === 'Dor', 'a press with no movement changes nothing')

await rollPain(page, painButton, 6)
assert(await painButton.textContent() === 'Dor 6' && await bench.getByText(STOP).isVisible(), 'rolling the dial to 6 before any set shows the score and the stop line')
await page.screenshot({ path: `${SHOTS}/pain-stop-mobile.png`, fullPage: true })
await doBench('60')
await reloadApp(page)
assert(await session.locator('.queue-row-done', { hasText: BENCH }).count() === 1, 'after a reload the finished Exercise is under Feitos')
await openLift(session, BENCH)
assert(await painButton.textContent() === 'Dor 6' && await bench.getByText(STOP).isVisible(), 'the score and the stop line stay after a reload')
assert((await readStored(page)).workoutSessions.version === WORKOUT_SESSIONS_SCHEMA_VERSION && (await benchStored(first)).pain === 6, 'the score is stored as 6 on the Exercise, at the current version')

const second = await goTo(2)
await startDay(page, 'Upper')
assert((await benchKgs(second)).every((kg) => kg === 60), `the next session holds 60 kg instead of 62,5 kg (got ${(await benchKgs(second)).join(', ')})`)
const held = await liftTarget(session, BENCH)
assert(await bench.getByLabel(`Kg da série 1 de ${BENCH}`).inputValue() === '60' && await bench.getByLabel(`Repetições da série 1 de ${BENCH}`).inputValue() === '8' && held.badge === 'Dor' && held.change === 'Dor 6 no último treino: mantém 60 kg × 8', `and its figures read 60 kg × 8 with the badge Dor, its reason naming the pain (got ${JSON.stringify(held)})`)
await rollPain(page, painButton, 7)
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
await rollPain(page, painButton, 3)
assert(await painButton.textContent() === 'Dor 3' && await bench.getByText(STOP).count() === 0, 'a score of 5 or less shows no stop line')
confirmNext(page, `Remover “${BENCH}”? Perdes a dor registada (3).`, { accept: false })
await removeSessionExercise(session, BENCH)
assert(await bench.count() === 1, 'removing an Exercise with a score asks first from its ⋯ menu, naming the pain but not its pending prefilled sets, and cancelling keeps it')
await openWorkoutTab(page, 'Plano de treino')
assert(await benchRow.locator('.pain-flag').count() === 0, 'and the plan row drops Dor')
await openWorkoutTab(page, 'Registo')

await goTo(2)
await openSessionCard(page, 'Upper')
await openLift(session, BENCH)
await rollPain(page, painButton, 'clear')
await rollPain(page, painButton, 7)
assert((await benchStored(addDays(FIXED_TODAY, -2))).lowerLoad === undefined, 'clearing a score drops its lower-load mark, so pain 6 then 7 stands again')
await goTo(1)
assert(await notice.count() === 0, 'an empty date between the two painful sessions and today, whose score is 3, lists no pain row: pain is judged as of today')

noErrors()
await browser.close()
