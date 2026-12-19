import { chromium } from 'playwright'
import { addExercise, appUrl, assert, blockCurrent, blockRows, createWorkoutPlan, EXERCISES_SCHEMA_VERSION, FIXED_TODAY, joinedNotice, joinInTurn, joinLine, leaveSuperset, noHorizontalScroll, openFresh, openJoinSheet, openLift, openPage, openWorkoutTab, readStored, reloadApp, roundSegments, seedStored, SHOTS, skipRest, startDay, supersetDock, supersetHeading, undoJoin, WORKOUT_SESSIONS_SCHEMA_VERSION } from './_driver.mjs'

const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { today: FIXED_TODAY, mobile: true, expectErrors: [] })
await openFresh(page, URL + '#treino')

const BENCH = 'Flat Barbell Bench Press'
const ROWS = 'Bent Over Barbell Rows'
const RAISES = 'Dumbbell Lateral Raises'
const CURLS = 'Standing Barbell Curls'
const PRESS_DOWNS = 'Cable Press-Downs'
const dockButton = page.getByRole('button', { name: /^Série \d+ feita$/ })
const rest = page.getByRole('region', { name: 'Descanso', exact: true })
const restTime = () => rest.locator('.rest-time').textContent()
const storedSessions = async () => (await readStored(page)).workoutSessions.sessions
const exerciseOf = async (session, name) => {
  const { exercises } = (await readStored(page)).exercises
  return session.exercises.find((e) => e.exerciseId === exercises.find((x) => x.name === name).id)
}
const kgOf = (name, set) => page.getByLabel(`Kg da série ${set} de ${name}`)
const repsOf = (name, set) => page.getByLabel(`Repetições da série ${set} de ${name}`)
const queueRow = (name) => page.locator('.queue-row').filter({ has: page.getByText(name, { exact: true }) })
const fill = async (name, set, kg, reps) => {
  await kgOf(name, set).fill(String(kg))
  await repsOf(name, set).fill(String(reps))
}
const setLine = () => page.locator('.focus-set-line').textContent()
const dockText = async () => (await supersetDock(page).textContent()).trim()
const targetsOk = async (scope) => {
  const sizes = await scope.locator('button, input').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent, ...e.getBoundingClientRect().toJSON() })))
  return sizes.filter((s) => s.width < 44 || s.height < 44).map((s) => `${s.name} ${Math.round(s.width)}×${Math.round(s.height)}`)
}
const dockTick = async () => {
  await supersetDock(page).click()
}
const readyFigures = async (name) => {
  const set = Number((await setLine()).match(/^Série (\d+)/)[1])
  if ((await repsOf(name, set).inputValue()) === '') await fill(name, set, 20, 12)
}
const tickBlockCurrent = async () => {
  const name = await blockCurrent(page)
  await readyFigures(name)
  await dockTick()
  return name
}

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await openWorkoutTab(page, 'Registo')
await startDay(page, 'Upper')

await queueRow(CURLS).click()
await fill(CURLS, 1, 20, 12)
await dockButton.click()
await skipRest(page)
assert((await page.getByRole('region', { name: /^Superset/ }).count()) === 0 && (await joinLine(page).count()) === 1, 'an Exercise on its own has Fazer outro em conjunto at the foot of its card and no block')
const [alone] = await storedSessions()
const stored = JSON.stringify(alone)

const sheet = await openJoinSheet(page)
const shortcuts = await sheet.locator('.join-shortcut').allTextContents()
assert(shortcuts.join('|') === 'Principais · 2|Secundários · 2|Isolamentos · 2|Abs · 1|Tudo o que falta · 7', `the sheet has a shortcut for each Role present and one for everything left (got ${shortcuts.join('|')})`)
const groups = await sheet.locator('.join-group-title').allTextContents()
assert(groups.join('|') === 'Principal|Secundário|Isolamento|Abs', 'the Exercises are grouped by Role')
assert((await sheet.getByRole('button', { name: /^Juntar/ }).isDisabled()) && (await sheet.getByRole('button', { name: /^Juntar/ }).textContent()) === 'Juntar exercícios', 'the button is off with nothing picked')
const row = sheet.getByRole('checkbox', { name: new RegExp(`^${RAISES}`) })
assert(((await row.locator('xpath=ancestor::label').textContent()) ?? '').includes('3 séries'), 'each Exercise shows its pending sets')
await sheet.getByRole('button', { name: 'Isolamentos · 2', exact: true }).click()
assert((await sheet.getByRole('checkbox', { checked: true }).count()) === 2 && (await sheet.getByRole('button', { name: /^Juntar/ }).textContent()) === 'Juntar 2 exercícios', 'one tap on Isolamentos · 2 ticks the group and the button reads Juntar 2 exercícios')
assert((await targetsOk(sheet)).length === 0, `every control of the sheet is 44 × 44 px or more (small: ${(await targetsOk(sheet)).join(', ')})`)
await page.screenshot({ path: `${SHOTS}/superset-juntar.png` })
await sheet.getByRole('button', { name: 'Fechar', exact: true }).click()
await sheet.waitFor({ state: 'detached' })

assert((await joinInTurn(page, 'Isolamentos · 2')) === 'Juntar 2 exercícios', 'Juntar 2 exercícios joins them')
assert((await supersetHeading(page)) === 'Superset · ronda 1 de 3', 'the block is headed Superset · ronda 1 de 3')
assert((await blockCurrent(page)) === CURLS && (await setLine()) === 'Série 2 de 3', 'the Exercise the user was on stays current, on its second set')
assert(JSON.stringify((await blockRows(page)).map((r) => [r.name, r.mark])) === JSON.stringify([[RAISES, '2'], [PRESS_DOWNS, '3']]), 'the others are rows with their place in the round, in session order')
assert((await roundSegments(page)) === 'seg-current pending pending', 'a segment for each round, the first current')
assert((await joinedNotice(page).textContent()).startsWith('2 exercícios juntos'), 'the line says 2 exercícios juntos')
const joined = (await storedSessions())[0]
assert(joined.exercises.length === alone.exercises.length && JSON.stringify(joined.exercises) === JSON.stringify(alone.exercises), 'joining stores no change to any Exercise or set')
await page.screenshot({ path: `${SHOTS}/superset-juntos.png` })
await undoJoin(page)
assert(JSON.stringify((await storedSessions())[0]) === stored && (await page.locator('.focus-set-label').textContent()) === 'Série 2 de 3', 'Anular puts the session back exactly')
await joinInTurn(page, 'Isolamentos · 2')

await page.locator('.block-row').filter({ hasText: RAISES }).click()
await fill(RAISES, 1, 10, 12)
await page.locator('.block-row').filter({ hasText: PRESS_DOWNS }).click()
await fill(PRESS_DOWNS, 1, 15, 12)
await page.locator('.block-row').filter({ hasText: CURLS }).click()
assert((await blockCurrent(page)) === CURLS, 'a tap on a row makes that Exercise the current one')
assert((await dockText()) === `Feitosegue ${RAISES}, sem descanso`, `the dock reads Feito with what follows under it (got ${await dockText()})`)

assert((await tickBlockCurrent()) === CURLS && (await rest.count()) === 0, 'Feito on the first Exercise starts no Rest')
assert((await blockCurrent(page)) === RAISES && (await blockRows(page)).find((r) => r.name === CURLS).mark === 'check', 'it makes the next one current and ticks the first in the round')
assert((await dockText()) === `Feitosegue ${PRESS_DOWNS}, sem descanso`, 'the dock names the one after')
assert((await tickBlockCurrent()) === RAISES && (await rest.count()) === 0, 'Feito on the second starts no Rest either')
assert((await dockText()) === 'Feito', 'at the round’s last Exercise the dock reads Feito alone')
await tickBlockCurrent()
assert((await rest.count()) === 1 && (await restTime()) === '1:30', 'Feito on the last one starts one Rest of 1:30')
assert((await supersetHeading(page)) === 'Superset · ronda 2 de 3' && (await blockCurrent(page)) === CURLS && (await setLine()) === 'Série 3 de 3', 'and the next round starts with the first Exercise on its next set')
await page.screenshot({ path: `${SHOTS}/superset-ronda.png` })
assert(await noHorizontalScroll(page, []), 'the page has no horizontal scroll at 390 px')
assert((await targetsOk(page.locator('.focus-session'))).length === 0, `every control of the focus view is 44 × 44 px or more (small: ${(await targetsOk(page.locator('.focus-session'))).join(', ')})`)
await skipRest(page)

await tickBlockCurrent()
const midRows = JSON.stringify(await blockRows(page))
assert((await blockCurrent(page)) === RAISES && (await supersetHeading(page)) === 'Superset · ronda 2 de 3', 'a tick in round 2 makes the next Exercise current')
await reloadApp(page)
assert((await supersetHeading(page)) === 'Superset · ronda 2 de 3' && (await blockCurrent(page)) === RAISES && JSON.stringify(await blockRows(page)) === midRows, 'a reload in the middle of a round shows the same block, round and current Exercise')

const before = await storedSessions()
const setsOf = (held) => JSON.stringify(held.sets.map((s) => [s.done, s.kg, s.reps]))
const heldBefore = setsOf(await exerciseOf(before[0], CURLS))
await joinInTurn(page, 'Principais · 2')
assert((await supersetHeading(page)) === 'Superset · ronda 2 de 4', 'joining mid-round keeps the round and adds one for the new Exercises')
assert(JSON.stringify((await blockRows(page)).map((r) => [r.name, r.mark])) === JSON.stringify([[CURLS, 'check'], [BENCH, '3'], [ROWS, '4'], [PRESS_DOWNS, '5']]), 'the Exercise already ticked in the round is not asked again in it')
assert(setsOf(await exerciseOf((await storedSessions())[0], CURLS)) === heldBefore, 'and its sets are as they were')

assert((await tickBlockCurrent()) === RAISES, 'Feito on Raises')
assert((await tickBlockCurrent()) === BENCH && (await tickBlockCurrent()) === ROWS && (await rest.count()) === 0, 'and on the two Principais, with no Rest in the round')
await tickBlockCurrent()
assert((await rest.count()) === 1 && (await restTime()) === '3:00', 'the round’s last tick rests 3:00 because a Principal was ticked in it')
await skipRest(page)

const endCard = page.getByRole('region', { name: 'Como foi o superset?', exact: true })
for (let i = 0; i < 60 && (await endCard.count()) === 0; i++) {
  await skipRest(page)
  await tickBlockCurrent()
}
assert((await endCard.count()) === 1 && (await endCard.locator('.end-card-name').textContent()) === 'Superset feito', 'the last tick of the superset shows Superset feito')
const members = [CURLS, RAISES, BENCH, ROWS, PRESS_DOWNS]
const names = await endCard.locator('.end-card-lift-name').allTextContents()
assert(names.length === 5 && members.every((m) => names.includes(m)), `one group of rows for each of the five Exercises, under its name (got ${names.join(', ')})`)
const { exercises: catalog } = (await readStored(page)).exercises
const [[superset]] = [(await storedSessions())[0].supersets]
assert(names.join('|') === superset.map(({ exerciseId }) => catalog.find((x) => x.id === exerciseId).name).join('|'), `the groups follow the superset's order (got ${names.join(', ')})`)
assert((await endCard.getByRole('heading', { level: 4 }).allTextContents()).join('|') === names.join('|') && (await endCard.getByRole('heading', { level: 5 }).count()) === 10 && (await endCard.getByRole('heading', { level: 3 }).count()) === 1, 'the title is h3, each Exercise h4 and its RIR and Dor h5')
assert((await endCard.getByRole('button', { name: '+ Nota', exact: true }).count()) === 5, 'each has + Nota')
await endCard.getByRole('region', { name: CURLS, exact: true }).getByRole('group', { name: 'RIR', exact: true }).getByRole('button', { name: '2', exact: true }).click()
await endCard.getByRole('region', { name: RAISES, exact: true }).getByRole('group', { name: 'RIR', exact: true }).getByRole('button', { name: '3', exact: true }).click()
await endCard.getByRole('region', { name: BENCH, exact: true }).getByRole('group', { name: 'Dor', exact: true }).getByRole('button', { name: '4', exact: true }).click()
const [ended] = await storedSessions()
assert((await exerciseOf(ended, CURLS)).rir === 2 && (await exerciseOf(ended, RAISES)).rir === 3 && (await exerciseOf(ended, BENCH)).pain === 4 && (await exerciseOf(ended, BENCH)).rir === undefined, 'each RIR and pain is stored on its own Exercise')
assert((await targetsOk(endCard)).length === 0 && (await noHorizontalScroll(page, [])), 'the card’s buttons are 44 px with no horizontal scroll')
await page.screenshot({ path: `${SHOTS}/superset-fim.png` })
const plan = (await readStored(page)).workoutPlans
assert(JSON.stringify(plan.plans[0].blocks[0].days[0].exercises.map((e) => e.sets)) === JSON.stringify([3, 3, 3, 3, 3, 3, 3, 3]), 'and the Workout Plan is unchanged')

await page.getByRole('button', { name: 'Voltar', exact: true }).click()
await page.getByRole('button', { name: 'Outro treino neste dia' }).click()
await page.getByRole('button', { name: 'Treino livre', exact: true }).click()
const free = page.getByRole('region', { name: 'Treino livre', exact: true })
await addExercise(free, CURLS)
await addExercise(free, PRESS_DOWNS)
for (const name of [CURLS, PRESS_DOWNS]) {
  await openLift(free, name)
  await fill(name, 1, 20, 12)
}
await openLift(free, CURLS)
assert((await joinInTurn(page, 'Isolamentos · 1')) === 'Juntar 1 exercício', 'a Role with one Exercise reads Juntar 1 exercício')
assert((await supersetHeading(page)) === 'Superset · ronda 1 de 3', `two Exercises of three sets, from their last session, make three rounds (got ${await supersetHeading(page)})`)
await tickBlockCurrent()
assert((await rest.count()) === 0 && (await blockCurrent(page)) === PRESS_DOWNS, 'in a superset of Curls and Press-Downs, Feito on Curls starts no Rest and makes Press-Downs current')
await tickBlockCurrent()
assert((await rest.count()) === 1 && (await restTime()) === '1:30' && (await blockCurrent(page)) === CURLS, 'Feito on Press-Downs starts one Rest of 1:30 and makes Curls current')
assert((await setLine()) === 'Série 2 de 3' && (await supersetHeading(page)) === 'Superset · ronda 2 de 3', 'on its next set')
await skipRest(page)
await leaveSuperset(free, CURLS)
const [, freed] = await storedSessions()
assert(freed.supersets === undefined && (await exerciseOf(freed, CURLS)).sets.filter((s) => s.done).length === 1 && (await exerciseOf(freed, PRESS_DOWNS)).sets.filter((s) => s.done).length === 1, 'Tirar do superset on one of two leaves two single Exercises with their done sets')
assert((await page.getByRole('region', { name: /^Superset/ }).count()) === 0 && (await dockButton.count()) === 1, 'the block is gone and the dock reads Série n feita again')

await page.close()
const desk = await openPage(browser, { today: FIXED_TODAY, mobile: false, expectErrors: [] })
const wide = desk.page
const exerciseDoc = { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'e-curls', name: CURLS }, { id: 'e-pd', name: PRESS_DOWNS }] }
const row3 = (kg) => Array.from({ length: 3 }, () => ({ done: false, kg, reps: 12, rir: null }))
const sessionDoc = {
  version: WORKOUT_SESSIONS_SCHEMA_VERSION,
  sessions: [{ id: 'ws-1', date: FIXED_TODAY, workoutDayId: null, exercises: [{ exerciseId: 'e-curls', sets: row3(20) }, { exerciseId: 'e-pd', sets: row3(15) }], supersets: [[{ exerciseId: 'e-curls', offset: 0 }, { exerciseId: 'e-pd', offset: 0 }]] }],
}
await seedStored(wide, URL, { exercises: exerciseDoc, workoutSessions: sessionDoc })
await wide.goto(URL + '#treino')
await wide.getByRole('navigation', { name: 'Secções' }).waitFor()
const card = wide.getByRole('region', { name: 'Treino livre', exact: true })
const together = card.getByRole('group', { name: 'Superset', exact: true })
assert((await together.locator('.session-superset-label').textContent()) === 'Superset' && (await together.locator('.lift-name').allTextContents()).join('|') === `${CURLS}|${PRESS_DOWNS}`, 'at 1280 px the two Exercises show together under Superset, in its order')
await wide.getByRole('button', { name: `Série 1 de ${CURLS} feita`, exact: true }).click()
assert((await wide.locator('.rest-time').count()) === 0, 'ticking the first starts no Rest')
await openLift(card, PRESS_DOWNS)
await wide.getByRole('button', { name: `Série 1 de ${PRESS_DOWNS} feita`, exact: true }).click()
assert((await wide.locator('.rest-time').count()) === 1 && (await wide.locator('.rest-time').textContent()) === '1:30', 'the round’s last tick starts one Rest of 1:30')
assert((await card.locator('.lift-summary').count()) === 0 && (await wide.getByLabel(`Kg da série 1 de ${CURLS}`).count()) === 1 && (await wide.getByLabel(`Kg da série 1 de ${PRESS_DOWNS}`).count()) === 1, 'both members stay open after the round’s last tick')
assert(await noHorizontalScroll(wide, []), 'no horizontal scroll at 1280 px')
await wide.screenshot({ path: `${SHOTS}/superset-desktop.png` })
desk.noErrors()

noErrors()
await browser.close()
