import { chromium } from 'playwright'
import { addExercise, appUrl, assert, confirmNext, createWorkoutPlan, dayPicks, exactly, liftTarget, loadApp, mondayWeeksAgo, noHorizontalScroll, openFresh, openLift, openPage, openSessionCard, openWorkoutTab, putSessions, putStore, readStored, reloadApp, SHOTS, startDay, synced, todayIso, WORKOUT_PLANS_SCHEMA_VERSION, workoutDay } from './_driver.mjs'
import { pressRir } from './_dial.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: null })
await openFresh(page, URL + '#treino')

const blocks = page.getByRole('region', { name: 'Blocos' })
const card = (name) => blocks.locator('.block-card', { has: page.locator('.block-card-name', { hasText: exactly(name) }) })
const startCard = () => page.getByRole('region', { name: /^(Sem treino registado|Registar as séries)$/ })
const startButtons = () => startCard().locator('.day-start button').allTextContents()
const names = (day) => day.locator('.planned-name').allTextContents().then((t) => t.join('|'))
const UPPER_A = 'Flat Barbell Bench Press|Bent Over Barbell Rows|Pull-Ups|Standing Overhead Barbell Press|Standing Barbell Curls|Cable Press-Downs|Flat Dumbbell Flyes|Dumbbell Lateral Raises'

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { days: 4, name: null })
assert((await blocks.locator('.block-card-name').allTextContents()).join('|') === 'Bloco A', 'a new plan has one block, Bloco A')
assert((await card('Bloco A').locator('.block-card-meta').allTextContents()).join('|') === '12 semanas|Semana 1 de 12', 'which lasts 12 weeks and is started: this is its week 1')
assert(await card('Bloco A').getAttribute('aria-current') === 'true' && await blocks.getByText('Ainda não começaste.', { exact: false }).count() === 0, 'a new plan needs no Começar aqui')
assert(await page.getByRole('button', { name: 'Remover bloco' }).count() === 0, 'the only block cannot be removed')
assert(await names(await workoutDay(page, 'Upper A')) === UPPER_A, 'Upper A comes filled from the template')
const rhythm = (name) => page.getByLabel(`Semanas leves de ${name}`)
const every = (name) => page.getByLabel(`Frequência da semana leve de ${name}`)
const lightHint = () => page.locator('.light-weeks .hint-text')
assert(await page.getByLabel(/^RIR da semana/).count() === 0, 'a block has no RIR target per week: each Role has its own')
assert(await page.getByRole('checkbox', { name: /Semana leve/ }).count() === 0, 'and no Semana leve checkbox: light weeks come on a rhythm')
assert(await rhythm('Bloco A').inputValue() === 'every' && await every('Bloco A').inputValue() === '6', 'Bloco A has a light week every 6 weeks')
assert(await lightHint().textContent() === 'Semanas leves: 6 e 12, com mais 2 RIR e dois terços das séries, para descarregar.', `and names them, weeks 6 and 12 (got ${await lightHint().textContent()})`)
await page.locator('.workout-block').screenshot({ path: `${SHOTS}/blocks-light-weeks.png` })
const created = (await readStored(page)).workoutPlans
assert(created.plans[0].start?.blockId === created.plans[0].blocks[0].id && created.plans[0].start.since === todayIso(), `the new plan’s cycle is stored as started on Bloco A today (got ${JSON.stringify(created.plans[0].start)})`)
assert(JSON.stringify(created.plans[0].blocks.map((b) => [b.weeks, b.lightEvery])) === '[[12,6]]', `and Bloco A is stored as 12 weeks, light every 6 (got ${JSON.stringify(created.plans[0].blocks.map((b) => [b.weeks, b.lightEvery]))})`)

await every('Bloco A').fill('5')
await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
assert(await rhythm('Bloco A').inputValue() === 'every' && await every('Bloco A').inputValue() === '5', 'every 5 weeks survives a reload')
assert(await lightHint().textContent() === 'Semanas leves: 5 e 10, com mais 2 RIR e dois terços das séries, para descarregar.', 'and names weeks 5 and 10')
await every('Bloco A').fill('13')
assert(await lightHint().textContent() === 'O bloco tem 12 semanas: não chega a ter semana leve.', 'a rhythm longer than the block says it has no light week')
await every('Bloco A').fill('6')

await blocks.getByRole('button', { name: 'Novo bloco', exact: true }).click()
assert((await blocks.locator('.block-card-name').allTextContents()).join('|') === 'Bloco A|Bloco B', 'Novo bloco adds Bloco B')
assert(await card('Bloco B').getAttribute('aria-pressed') === 'true', 'and selects it')
assert(await rhythm('Bloco B').inputValue() === 'every' && await every('Bloco B').inputValue() === '6', 'copying the block it came from, light every 6 weeks')
const upperB = await workoutDay(page, 'Upper A')
assert(await names(upperB) === UPPER_A, 'and its days, with the same exercises')
await upperB.getByRole('button', { name: 'Remover Standing Barbell Curls de Upper A' }).click()
await addExercise(upperB, 'Cable Curls')
assert((await names(upperB)).endsWith('Dumbbell Lateral Raises|Cable Curls · novo'), 'an exercise not in the block before is marked novo')
assert(await upperB.locator('.planned-new').count() === 1, 'and only that one')
await rhythm('Bloco B').selectOption('all')
assert(await every('Bloco B').count() === 0 && await lightHint().textContent() === 'Todas as semanas são leves: mais 2 RIR e dois terços das séries, para descarregar.', 'Todas as semanas makes every week of Bloco B light')
await page.getByLabel('Semanas de Bloco B').fill('4')
assert(await rhythm('Bloco B').inputValue() === 'all', 'and changing its weeks keeps it')
await page.screenshot({ path: `${SHOTS}/blocks-plan-desktop.png`, fullPage: true })

await card('Bloco A').click()
assert(await names(await workoutDay(page, 'Upper A')) === UPPER_A, 'selecting Bloco A shows its own days, unchanged')
await page.getByLabel('Semanas de Bloco A').fill('1')
await rhythm('Bloco A').selectOption('off')
assert(await every('Bloco A').count() === 0 && await lightHint().count() === 0, 'Nenhuma turns Bloco A’s light weeks off')
confirmNext(page, 'Recomeçar o ciclo no Bloco A esta semana?', { accept: true })
await page.getByRole('button', { name: 'Começar aqui' }).click()
assert(await card('Bloco A').getAttribute('aria-current') === 'true', 'Começar aqui, confirmed, keeps Bloco A the current block')
assert((await card('Bloco A').locator('.block-card-meta').allTextContents()).join('|') === '1 semana|Semana 1 de 1', 'in its week 1')
assert(await (await workoutDay(page, 'Upper A')).locator('.run-line').count() === 8, 'the current block’s days show each Exercise’s run line')
await card('Bloco B').click()
assert(await (await workoutDay(page, 'Upper A')).locator('.run-line').count() === 0, 'and a block not being trained shows none')
await workoutDay(page, 'Lower A')
await card('Bloco A').click()
assert(await page.getByRole('navigation', { name: 'Dias de Bloco A' }).getByRole('button', { name: 'Lower A', exact: true }).getAttribute('aria-current') === 'page', 'switching block keeps the day position selected')
await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
await card('Bloco A').click()
assert(await rhythm('Bloco A').inputValue() === 'off', 'Nenhuma survives a reload')
await card('Bloco B').click()
assert(await rhythm('Bloco B').inputValue() === 'all', 'and so does Todas as semanas')
await workoutDay(page, 'Upper A')

await openWorkoutTab(page, 'Registo')
assert(await startCard().locator('.block-line').textContent() === 'Bloco A · semana 1 de 1 · próxima semana leve', `Registo names the block and week, and that next week, Bloco B’s first, is light (got ${await startCard().locator('.block-line').textContent()})`)
assert((await startButtons()).join('|') === 'Começar Upper A|Treino livre' && (await dayPicks(page)).join('|') === 'Upper A ainda não|Lower A ainda não|Upper B ainda não|Lower B ainda não', 'and starts from the current block’s days, all equal')
assert(await page.getByRole('region', { name: 'Novo bloco' }).count() === 0, 'the cycle’s first week has no new-block notice')

const startedOnA = (await readStored(page)).workoutPlans
const onB = { ...startedOnA.plans[0], start: { ...startedOnA.plans[0].start, blockId: startedOnA.plans[0].blocks[1].id } }
await putStore(page, URL, 'workoutPlans', { ...startedOnA, plans: [onB] })
await loadApp(page, `${URL}#treino/${mondayWeeksAgo(1)}`)
await openWorkoutTab(page, 'Registo')
assert(await startCard().locator('.block-line').textContent() === 'Bloco B · semana leve', 'a date before the Cycle Start names the block the cycle starts on, not the first block, with no week, light since every week of it is')
await putStore(page, URL, 'workoutPlans', startedOnA)
await loadApp(page, `${URL}#treino`)
await openWorkoutTab(page, 'Registo')

const stored = await readStored(page)
const plans = stored.workoutPlans
assert(plans.version === WORKOUT_PLANS_SCHEMA_VERSION && plans.plans[0].blocks.map((b) => b.lightEvery).join() === ',1' && !('light' in plans.plans[0].blocks[0]), `Bloco A is stored with no light weeks and Bloco B light every week (got ${JSON.stringify(plans.plans[0].blocks.map((b) => b.lightEvery))})`)
assert(plans.plans[0].split === 'ul' && plans.plans[0].start.since === todayIso(), `the start is stored as today (got ${JSON.stringify(plans.plans[0].start)})`)
const bench = stored.exercises.exercises.find((e) => e.name === 'Flat Barbell Bench Press').id
const pressDowns = stored.exercises.exercises.find((e) => e.name === 'Cable Press-Downs').id
const upperADay = plans.plans[0].blocks[0].days[0].id
await putStore(page, URL, 'workoutPlans', { ...plans, plans: [{ ...plans.plans[0], start: { ...plans.plans[0].start, since: mondayWeeksAgo(2) } }] })
const seeded = { id: 'seeded', date: mondayWeeksAgo(1), workoutDayId: upperADay, exercises: [
  { exerciseId: bench, sets: [{ done: true, kg: 60, reps: 7, rir: 2 }], target: { kg: 60, reps: 7, rir: 2 } },
  { exerciseId: pressDowns, sets: [{ done: true, kg: 20, reps: 12, rir: 1 }] },
] }
await putSessions(page, URL, [seeded])
await reloadApp(page)

const notice = page.getByRole('region', { name: 'Novo bloco' })
assert((await notice.locator('p').allTextContents()).join('|') === 'Começa o Bloco B esta semana.|Entram: Cable Curls|Saem: Standing Barbell Curls', 'after a week without training and one with, Bloco B starts with what comes in and goes')
assert(await startCard().locator('.block-line').textContent() === 'Bloco B · semana 1 de 4 · semana leve', 'Registo names Bloco B, its week 1, and that it is a light week')
assert((await startButtons()).join('|') === 'Começar Lower A|Treino livre' && (await dayPicks(page))[0].startsWith('Upper A há '), 'the days carry into Bloco B by their place: Upper A shows its last session and Lower A, not yet trained, is selected')
await page.screenshot({ path: `${SHOTS}/blocks-registo-desktop.png`, fullPage: true })
await page.setViewportSize({ width: 390, height: 844 })
assert(await noHorizontalScroll(page, []), 'Registo with the notice has no horizontal scroll at 390 px')
await page.screenshot({ path: `${SHOTS}/blocks-registo-mobile.png`, fullPage: true })
await startDay(page, 'Upper A')
const session = page.getByRole('region', { name: 'Upper A', exact: true })
assert((await session.locator('.lift-name').allTextContents()).at(-1) === 'Cable Curls', 'starting Upper A logs Bloco B’s exercises')
assert(await session.getByLabel('Kg da série 1 de Flat Barbell Bench Press').inputValue() === '60', 'the bench press is suggested from the last time it was done')
assert(await session.getByLabel(/^Kg da série \d+ de Flat Barbell Bench Press$/).count() === 2, 'and its planned 3 sets start as 2 in the light week')
assert(await session.getByLabel('Repetições da série 1 de Flat Barbell Bench Press').inputValue() === '6', 'in light Bloco B the bench press aims at RIR 4: the 7 done on target at RIR 2, plus one, minus two')
const benchTarget = await liftTarget(session, 'Flat Barbell Bench Press')
assert(JSON.stringify(benchTarget) === JSON.stringify({ today: 'Hoje 60 kg × 6', badge: '−1 rep', last: 'Última vez 60 kg × 7', change: 'Semana leve: alvo RIR 4', aim: 'alvo 6–8 · RIR 4' }), `the target line reads today’s load, one rep less, and last time, and its reason names the light week’s target (got ${JSON.stringify(benchTarget)})`)
const pressDownsTarget = await liftTarget(session, 'Cable Press-Downs')
assert(pressDownsTarget.change === 'Semana leve: alvo RIR 2–5' && pressDownsTarget.last.startsWith('Última vez 20 kg × 12'), `a session that kept no target is read against Isolamento’s 0–3, so the light week names its change (got ${JSON.stringify(pressDownsTarget)})`)
const targetChips = async (name) => {
  let green = []
  await openLift(session, name)
  await pressRir(page, session.getByRole('button', { name: `RIR de ${name}` }), async () => { green = await page.locator('.dial .dial-target').allTextContents() })
  return green
}
assert((await targetChips('Flat Barbell Bench Press')).join(' ') === '4', 'the bench press’s RIR dial marks its light target, RIR 4')
assert((await targetChips('Cable Curls')).join(' ') === '2 3 4 5+' && (await liftTarget(session, 'Cable Curls')).aim.endsWith('· RIR 2–5'), 'Cable Curls, new with no history, names and marks Isolamento’s light target 2–5')
assert((await liftTarget(session, 'Flat Barbell Bench Press')).aim.endsWith('· RIR 4'), 'and its reason names it')
const started = (await readStored(page)).workoutSessions
const pressDownsOnly = { ...started.sessions[1], exercises: started.sessions[1].exercises.filter((e) => e.exerciseId === pressDowns) }
assert(JSON.stringify(pressDownsOnly.exercises[0].target) === '{"kg":20,"reps":11,"rir":2,"rirMax":5,"light":true}', `an Isolamento exercise keeps its light RIR Target 2–5, marked light (got ${JSON.stringify(pressDownsOnly.exercises[0].target)})`)
await putStore(page, URL, 'workoutSessions', { ...started, sessions: [started.sessions[0], pressDownsOnly] })
await reloadApp(page)
assert((await targetChips('Cable Press-Downs')).join(' ') === '2 3 4 5+', 'its RIR dial marks every RIR from 2 to 5 or more')
const reloaded = await liftTarget(session, 'Cable Press-Downs')
assert(reloaded.change === 'Semana leve: alvo RIR 2–5' && reloaded.last.startsWith('Última vez 20 kg × 12'), 'the saved reason is still shown after a reload')
const { reason: _saved, ...unreasoned } = pressDownsOnly.exercises[0]
await putStore(page, URL, 'workoutSessions', { ...started, sessions: [started.sessions[0], { ...pressDownsOnly, exercises: [unreasoned] }] })
await reloadApp(page)
const unreasonedTarget = await liftTarget(session, 'Cable Press-Downs')
assert(unreasonedTarget.last === null && unreasonedTarget.change === null && unreasonedTarget.today === 'Hoje 20 kg × 11', 'a session saved without a reason shows no last session, and the card does not rebuild one')
await putStore(page, URL, 'workoutSessions', { ...started, sessions: [started.sessions[0], pressDownsOnly] })
await reloadApp(page)

await openWorkoutTab(page, 'Plano de treino')
assert(await card('Bloco B').getAttribute('aria-current') === 'true', 'the plan marks Bloco B as current')
assert(await noHorizontalScroll(page, []), 'Plano de treino with two blocks has no horizontal scroll at 390 px')
await page.screenshot({ path: `${SHOTS}/blocks-plan-mobile.png`, fullPage: true })

const REMOVE_B = 'Remover o “Bloco B” e os seus dias? Os treinos registados ficam.'
confirmNext(page, REMOVE_B, { accept: false })
await page.getByRole('button', { name: 'Remover bloco' }).click()
assert((await blocks.locator('.block-card-name').allTextContents()).join('|') === 'Bloco A|Bloco B', 'Cancelar on the confirm keeps Bloco B')
confirmNext(page, REMOVE_B, { accept: true })
await page.getByRole('button', { name: 'Remover bloco' }).click()
assert((await blocks.locator('.block-card-name').allTextContents()).join('|') === 'Bloco A', 'Remover bloco removes the selected block')
assert(await page.getByRole('button', { name: 'Remover bloco' }).count() === 0, 'and the last one stays')
await openWorkoutTab(page, 'Registo')
await openSessionCard(page, 'Upper A')
const kept = await liftTarget(page.getByRole('region', { name: 'Upper A', exact: true }), 'Cable Press-Downs')
assert(kept.change === 'Semana leve: alvo RIR 2–5' && kept.last.startsWith('Última vez 20 kg × 12'), 'a started session keeps its day name and its reason after the block it came from is removed')

await synced(page)
noErrors()
await browser.close()
