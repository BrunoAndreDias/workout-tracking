import { chromium } from 'playwright'
import { appUrl, assert, closePlanned, createWorkoutPlan, mondayWeeksAgo, noHorizontalScroll, openFresh, openPage, openPlanned, openWorkoutTab, pickExercise, putSessions, putStore, readStored, reloadApp, SHOTS, startDay, todayIso, workoutDay, FIXED_TODAY } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: FIXED_TODAY })
await openFresh(page, URL + '#treino')

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { days: 3, name: null })
const created = await readStored(page)
const idOf = (name) => created.exercises.exercises.find((e) => e.name === name).id
const [bench, raises, curls, pullUps] = ['Flat Barbell Bench Press', 'Dumbbell Lateral Raises', 'Standing Barbell Curls', 'Pull-Ups'].map(idOf)

const lifted = (exerciseId, kg, reps) => ({ exerciseId, sets: [{ done: true, kg, reps, rir: 2 }] })
const week = (n, kg) => ({ id: `w${n}`, date: mondayWeeksAgo(n), workoutDayId: null, exercises: [lifted(bench, kg.bench, 6), lifted(pullUps, kg.pull, 6), lifted(raises, kg.raises, 12), lifted(curls, kg.curls, 10)] })
const BASE = { bench: 100, pull: 20, raises: 10, curls: 30 }
const NOW = { bench: 94, pull: 19, raises: 9.3, curls: 30.9 }
const sessions = [week(3, BASE), week(2, BASE), week(1, NOW)]

async function seed(shift) {
  const plans = structuredClone(created.workoutPlans)
  plans.plans[0].start = { blockId: plans.plans[0].blocks[0].id, since: mondayWeeksAgo(3 + shift) }
  for (const r of plans.plans[0].blocks[0].runs) r.since = mondayWeeksAgo(3 + shift)
  await putStore(page, URL, 'workoutPlans', plans)
  await putSessions(page, URL, sessions.map((s) => ({ ...s, date: mondayWeeksAgo(Number(s.id.slice(1)) + shift) })))
  await reloadApp(page)
  await openWorkoutTab(page, 'Registo')
}

const panel = () => page.getByRole('region', { name: 'Semana passada' })
const rows = async () => {
  const names = await panel().locator('.start-row-name').allTextContents()
  const changes = await panel().locator('.start-row-target').allTextContents()
  return names.map((name, i) => `${name} ${changes[i]}`).toSorted()
}
const blockLine = () => page.locator('.block-line').first().textContent()
const dayPlan = (stored, name) => stored.workoutPlans.plans[0].blocks[0].days.find((d) => d.name === name)
const plannedOn = (stored, id) => stored.workoutPlans.plans[0].blocks[0].days.filter((d) => d.exercises.some((p) => p.exerciseId === id)).map((d) => d.name)
const todaySession = (stored) => stored.workoutSessions.sessions.find((s) => s.date === todayIso())
const reduced = (sets) => Math.max(1, Math.round((sets * 2) / 3))
const lightDialog = () => page.getByRole('dialog', { name: 'Semana leve', exact: true })
async function tick(names) {
  const dialog = lightDialog()
  for (const box of await dialog.getByRole('checkbox').all()) await box.setChecked(false)
  for (const name of names ?? []) await dialog.getByRole('checkbox', { name }).check()
}
const tickEvery = async () => {
  for (const box of await lightDialog().getByRole('checkbox').all()) await box.setChecked(true)
}

await seed(0)
assert((await panel().locator('.last-week-counts').textContent()) === '3 desceram · 1 subiu', 'the panel counts the Exercises that fell and rose, with no "iguais" when none is the same')
assert((await rows()).join('|') === 'Dumbbell Lateral Raises −7 %|Flat Barbell Bench Press −6 %|Pull-Ups −5 %|Standing Barbell Curls +3 %', `it lists exactly the four that moved (got ${(await rows()).join('|')})`)
assert((await panel().getByRole('button', { name: /^Trocar .* \(semana passada\)$/ }).count()) === 4, 'every row, a fall or a rise, has Trocar')
await page.screenshot({ path: `${SHOTS}/last-week-desktop.png`, fullPage: true })
await page.setViewportSize({ width: 390, height: 844 })
assert(await noHorizontalScroll(page, []), 'Registo with Semana passada has no horizontal scroll at 390 px')
await page.screenshot({ path: `${SHOTS}/last-week-mobile.png`, fullPage: true })
await page.setViewportSize({ width: 1280, height: 900 })

await panel().getByRole('button', { name: 'Semana leve', exact: true }).click()
const preticked = await lightDialog().getByRole('checkbox', { checked: true }).evaluateAll((boxes) => boxes.map((b) => b.closest('label').textContent.trim()).toSorted())
assert(preticked.join('|') === 'Dumbbell Lateral Raises|Flat Barbell Bench Press|Pull-Ups', `the Exercises that fell come pre-ticked (got ${preticked.join('|')})`)
await tickEvery()
await lightDialog().getByRole('button', { name: 'Começar semana leve' }).click()
assert((await blockLine()).includes('semana leve') && !(await blockLine()).includes('próxima'), 'a whole early light week makes this week light in the block line')
assert(await panel().getByRole('button', { name: 'Cancelar semana leve' }).count() === 1, 'and it can be cancelled until the week holds a done set')
await startDay(page, 'Upper')
const wholeStored = await readStored(page)
const upper = dayPlan(wholeStored, 'Upper')
const started = todaySession(wholeStored)
assert(started.exercises.every((e, i) => e.sets.length === reduced(upper.exercises[i].sets)), 'every Exercise starts with two thirds of its planned sets')
assert(started.exercises.filter((e) => e.target).every((e) => e.target.light === true), 'and a target marked light')
await openWorkoutTab(page, 'Plano de treino')
const hint = await page.locator('.light-weeks .hint-text').textContent()
assert(hint.startsWith('Semanas leves: 4 e 10,'), `the rhythm counts again from this week: week 10 is light and week 12 is not (got "${hint}")`)
assert(wholeStored.workoutPlans.plans[0].earlyLight.length === 1 && wholeStored.workoutPlans.plans[0].earlyLight[0].exerciseIds === null, 'the plan stores the whole week as one early light week')

await seed(0)
await panel().getByRole('button', { name: 'Semana leve', exact: true }).click()
await tick(['Flat Barbell Bench Press', 'Pull-Ups'])
await lightDialog().getByRole('button', { name: 'Começar semana leve' }).click()
assert((await blockLine()).includes('semana leve em alguns exercícios'), 'a partial week says only some Exercises are light')
await startDay(page, 'Upper')
const partialStored = await readStored(page)
const partialSession = todaySession(partialStored)
const lightOf = (id) => partialSession.exercises.find((e) => e.exerciseId === id)
const plannedSets = (id) => dayPlan(partialStored, 'Upper').exercises.find((p) => p.exerciseId === id).sets
assert(lightOf(bench).sets.length === reduced(plannedSets(bench)) && lightOf(bench).target.light === true, 'a ticked Exercise starts reduced and light')
assert(lightOf(pullUps) === undefined || lightOf(pullUps).sets.length === reduced(plannedSets(pullUps)), 'so does the other ticked one, when the day plans it')
const unticked = partialSession.exercises.filter((e) => ![bench, pullUps].includes(e.exerciseId))
assert(unticked.length > 0 && unticked.every((e) => e.sets.length === dayPlan(partialStored, 'Upper').exercises.find((p) => p.exerciseId === e.exerciseId).sets && e.target?.light !== true), 'the rest train as planned')
await openWorkoutTab(page, 'Plano de treino')
assert((await page.locator('.light-weeks .hint-text').textContent()).includes('6 e 12'), 'a partial week leaves the rhythm alone: weeks 6 and 12 stay light')
assert((await page.locator('.light-weeks .hint-text').textContent()).includes('Semana 4 leve só em alguns exercícios'), 'and the block editor says week 4 is light for some Exercises only')

const noRhythm = structuredClone(partialStored.workoutPlans)
noRhythm.plans[0].blocks[0].lightEvery = null
await putStore(page, URL, 'workoutPlans', noRhythm)
await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
assert((await page.locator('.light-weeks .hint-text').textContent()) === 'Semana 4 leve só em alguns exercícios.', 'with no rhythm the block editor still lists the early light week')

await seed(0)
const withDone = [...sessions, { id: 'now', date: todayIso(), workoutDayId: null, exercises: [lifted(bench, 94, 6)] }]
await putSessions(page, URL, withDone)
await reloadApp(page)
await openWorkoutTab(page, 'Registo')
await panel().getByRole('button', { name: 'Semana leve', exact: true }).click()
assert((await lightDialog().textContent()).includes('próxima semana de treino'), 'with a set done this week, the dialog says the light week lands on the next training week')
await tickEvery()
await lightDialog().getByRole('button', { name: 'Começar semana leve' }).click()
await page.getByRole('button', { name: 'Outro treino neste dia' }).click()
assert((await blockLine()).includes('próxima semana leve') && !(await blockLine()).includes('· semana leve'), 'the block line says próxima semana leve now, not this week')
const nextWeekFrom = (await readStored(page)).workoutPlans.plans[0].earlyLight[0].from
assert(nextWeekFrom > todayIso(), 'the stored week starts from next Monday')
const stored = await readStored(page)
const shifted = structuredClone(stored.workoutPlans)
shifted.plans[0].start = { ...shifted.plans[0].start, since: mondayWeeksAgo(4) }
shifted.plans[0].earlyLight = shifted.plans[0].earlyLight.map((w) => ({ ...w, from: mondayWeeksAgo(0) }))
await putStore(page, URL, 'workoutPlans', shifted)
await putSessions(page, URL, [...sessions, { id: 'now', date: mondayWeeksAgo(1), workoutDayId: null, exercises: [lifted(bench, 94, 6)] }].map((s) => (s.id.startsWith('w') ? { ...s, date: mondayWeeksAgo(Number(s.id.slice(1)) + 1) } : s)))
await reloadApp(page)
await openWorkoutTab(page, 'Registo')
assert((await blockLine()).includes('· semana leve'), 'once the next week comes, it is the light one')
await startDay(page, 'Upper')
const nextStored = await readStored(page)
const nextSession = todaySession(nextStored)
assert(nextSession.exercises.every((e, i) => e.sets.length === reduced(dayPlan(nextStored, 'Upper').exercises[i].sets)), 'and its session starts with two thirds of the sets')

await seed(0)
await panel().getByRole('button', { name: 'Semana leve', exact: true }).click()
await tickEvery()
await lightDialog().getByRole('button', { name: 'Começar semana leve' }).click()
await panel().getByRole('button', { name: 'Cancelar semana leve' }).click()
assert((await readStored(page)).workoutPlans.plans[0].earlyLight === undefined, 'Cancelar semana leve takes the stored week off the plan')
assert(await panel().getByRole('button', { name: 'Semana leve', exact: true }).count() === 1, 'and offers the light week again')

await seed(0)
const twoDays = plannedOn(created, curls)
assert(twoDays.length === 2, `the curls are planned on two days (got ${twoDays.join('|')})`)
await panel().getByRole('button', { name: 'Trocar Standing Barbell Curls (semana passada)' }).click()
const firstSection = await page.getByRole('dialog', { name: /^(Adicionar|Trocar) exercício$/ }).locator('.panel-body section').first().getAttribute('aria-label')
assert(firstSection === 'Outro ângulo', 'Trocar from the panel lists another angle first')
await pickExercise(page, 'Standing Dumbbell Curls')
const swapped = await readStored(page)
const dumbbell = swapped.exercises.exercises.find((e) => e.name === 'Standing Dumbbell Curls').id
assert(plannedOn(swapped, dumbbell).join('|') === twoDays.join('|') && plannedOn(swapped, curls).length === 0, 'the panel swap changes the Exercise on both days')
assert(swapped.workoutPlans.plans[0].blocks[0].runs.filter((r) => r.exerciseId === dumbbell).length === 1, 'and starts one new Exercise Run')

await openWorkoutTab(page, 'Plano de treino')
const swapAsk = page.getByRole('group', { name: 'Trocar em' })
const first = await workoutDay(page, twoDays[0])
const nameById = (id) => created.exercises.exercises.find((e) => e.id === id).name
const single = created.workoutPlans.plans[0].blocks[0].days.find((d) => d.name === twoDays[0]).exercises.map((p) => p.exerciseId).find((id) => plannedOn(created, id).length === 1)
const onePanel = await openPlanned(first, nameById(single))
await onePanel.getByRole('button', { name: 'Trocar exercício', exact: true }).click()
assert(await swapAsk.count() === 0 && await page.getByRole('dialog', { name: 'Trocar exercício' }).count() === 1, 'an Exercise on one day is swapped with no question')
await page.getByRole('dialog', { name: 'Trocar exercício' }).getByRole('button', { name: 'Fechar', exact: true }).click()
await closePlanned(onePanel)
const several = await openPlanned(first, 'Standing Dumbbell Curls')
await several.getByRole('button', { name: 'Trocar exercício', exact: true }).click()
assert((await swapAsk.getByRole('button').allTextContents()).join('|') === `Só em ${twoDays[0]}|Em todos os dias (2)`, 'an Exercise on two days asks where to swap it')
await swapAsk.getByRole('button', { name: `Só em ${twoDays[0]}` }).click()
await pickExercise(page, 'Hammer Curls')
const hammer = (await readStored(page)).exercises.exercises.find((e) => e.name === 'Hammer Curls').id
assert(plannedOn(await readStored(page), hammer).join('|') === twoDays[0], 'Só em keeps today’s behaviour: only that day changes')
await closePlanned(page.getByRole('dialog', { name: 'Hammer Curls', exact: true }))
const other = await workoutDay(page, twoDays[1])
const again = await openPlanned(other, 'Standing Dumbbell Curls')
await again.getByRole('button', { name: 'Trocar exercício', exact: true }).click()
assert(await swapAsk.count() === 0 && await page.getByRole('dialog', { name: 'Trocar exercício' }).count() === 1, 'the other day, where the Exercise is now alone, swaps with no question')
await page.getByRole('dialog', { name: 'Trocar exercício' }).getByRole('button', { name: 'Fechar', exact: true }).click()
await closePlanned(again)

await seed(0)
await openWorkoutTab(page, 'Plano de treino')
const everyDay = await openPlanned(await workoutDay(page, twoDays[0]), 'Standing Barbell Curls')
await everyDay.getByRole('button', { name: 'Trocar exercício', exact: true }).click()
await swapAsk.getByRole('button', { name: 'Em todos os dias (2)' }).click()
assert((await page.getByRole('dialog', { name: /^(Adicionar|Trocar) exercício$/ }).locator('.panel-body section').first().getAttribute('aria-label')) === 'Outro ângulo', 'Em todos os dias lists another angle first, like the panel’s Trocar')
await pickExercise(page, 'Standing Dumbbell Curls')
const all = await readStored(page)
assert(plannedOn(all, all.exercises.exercises.find((e) => e.name === 'Standing Dumbbell Curls').id).join('|') === twoDays.join('|') && plannedOn(all, curls).length === 0, 'Em todos os dias swaps the Exercise on every day that plans it')

noErrors()
await browser.close()
