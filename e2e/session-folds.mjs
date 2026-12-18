import { chromium } from 'playwright'
import { addDays } from '../src/domain/dates.ts'
import { appUrl, assert, confirmNext, createWorkoutPlan, FIXED_TODAY, liftTarget, noHorizontalScroll, openFresh, openPage, openWorkoutTab, putSessions, readStored, reloadApp, removeLastSet, SHOTS, startDay } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { today: FIXED_TODAY, mobile: true, expectErrors: [] })
await openFresh(page, URL + '#treino')

const BENCH = 'Flat Barbell Bench Press'
const ROWS = 'Bent Over Barbell Rows'
const OHP = 'Standing Overhead Barbell Press'
const session = page.getByRole('region', { name: 'Upper', exact: true })
const lift = (name) => session.getByRole('group', { name, exact: true })
const open = () => session.locator('.lift-open').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')).join('|'))
const tick = (name, n) => lift(name).getByRole('button', { name: `Série ${n} de ${name} feita` }).click()

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
const { exercises } = await readStored(page)
const done = { done: true, kg: 47.5, reps: 10, rir: null }
await putSessions(page, URL, [{ id: 'w1', date: addDays(FIXED_TODAY, -2), workoutDayId: null, exercises: exercises.exercises.map((e) => ({ exerciseId: e.id, sets: [done, done, done] })) }])
await reloadApp(page)
await openWorkoutTab(page, 'Registo')
await startDay(page, 'Upper')

const folded = await session.locator('.lift-summary').allTextContents()
assert(await open() === BENCH && folded.length === 7, `a session started from a day of 8 Exercises shows 1 open and 7 folded (got ${await open()} and ${folded.length})`)
assert(folded.every((line) => / × \d+(,\d+)? kg × \d+$/.test(line)), `each folded line shows its sets and target (got ${folded.join(' | ')})`)
assert(folded[0] === `${ROWS}3 × 50 kg × 7`, `the first reads ${ROWS} 3 × 50 kg × 7 (got ${folded[0]})`)
const bench = await liftTarget(session, BENCH)
assert(Object.values(bench).join('|') === 'Hoje 50 kg × 7|+2,5 kg|Última vez 47,5 kg × 10, 10, 10|Sobram repetições acima de 6–8: sobe para 50 kg|alvo 6–8 · RIR 2', `a rising target reads Hoje, its +2,5 kg badge and Última vez, and a tap shows the change and alvo … · RIR … (got ${JSON.stringify(bench)})`)
await page.screenshot({ path: `${SHOTS}/session-folds-mobile.png` })
assert(await noHorizontalScroll(page, []), 'the session has no horizontal scroll at 390 px')

const box = async (locator) => locator.boundingBox().then((b) => `${Math.round(b.width)}×${Math.round(b.height)}`)
const sizes = [`Kg da série 1 de ${BENCH}`, `Repetições da série 1 de ${BENCH}`].map((label) => box(lift(BENCH).getByLabel(label)))
sizes.push(box(lift(BENCH).getByRole('button', { name: `RIR da série 1 de ${BENCH}` })), box(lift(BENCH).getByRole('button', { name: `Série 1 de ${BENCH} feita` })))
const circle = await lift(BENCH).locator('.rir-set').first().evaluate((e) => getComputedStyle(e, '::before').inset)
assert((await Promise.all(sizes)).join(' ') === '72×46 60×46 44×44 46×46' && circle === '2px', `kg and reps are 46 px tall, the RIR circle 40 px in a 44 px button, the tick 46 px (got ${(await Promise.all(sizes)).join(' ')}, inset ${circle})`)
assert(await session.getByRole('button', { name: /^Remover/ }).count() === 0, 'no remove button sits in a head or a set row')

for (const n of [1, 2, 3]) await tick(BENCH, n)
assert(await open() === `${BENCH}|${ROWS}`, 'ticking the last set keeps the finished Exercise open and opens the next one with a pending set')
await tick(ROWS, 1)
assert(await open() === ROWS && (await lift(BENCH).locator('.lift-summary').textContent()) === `${BENCH}50 kg × 7 · 7 · 7`, 'ticking a set of the next folds the finished one to its sets done')
await lift(OHP).locator('.lift-summary').click()
assert(await open() === `${ROWS}|${OHP}`, 'tapping a folded Exercise opens it without folding the current one')
await lift(OHP).locator('.lift-head-btn').click()
assert(await open() === ROWS, 'tapping an open Exercise’s name folds it')
assert(await lift(ROWS).getByRole('button', { name: `${ROWS}, 1/3`, exact: true }).getAttribute('aria-expanded') === 'true' && await lift(BENCH).getByRole('button', { name: `${BENCH}, feito, 50 kg × 7 · 7 · 7`, exact: true }).getAttribute('aria-expanded') === 'false', 'each toggle’s accessible name separates the name from its count or sets')
const toggles = await session.locator('.lift-summary, .lift-head-btn').evaluateAll((els) => els.map((e) => `${e.tagName}:${e.getAttribute('aria-expanded')}:${e.getBoundingClientRect().height >= 44}`))
assert(toggles.length === 8 && toggles.every((t) => /^BUTTON:(true|false):true$/.test(t)), `every folded line and name row is a button with aria-expanded, 44 px or taller (got ${toggles.join(' ')})`)

confirmNext(page, `Remover a série 3 de “${ROWS}” (50 kg × 7)?`, { accept: true })
await removeLastSet(session, ROWS)
await reloadApp(page)
assert(await open() === ROWS && (await lift(ROWS).locator('.set-row').count()) === 2, 'after a reload the first Exercise with a pending set is open, with the set removed from its ⋯ menu gone')
const stored = (await readStored(page)).workoutSessions.sessions.find((s) => s.date === FIXED_TODAY)
assert(stored.exercises[0].sets.every((s) => s.done && s.kg === 50 && s.reps === 7) && stored.exercises[1].sets.length === 2, 'the store holds the 3 bench sets done at 50 kg × 7 and 2 sets of rows')

noErrors()
await browser.close()
