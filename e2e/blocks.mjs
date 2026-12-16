import { chromium } from 'playwright'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { addExercise, appUrl, assert, confirmNext, createWorkoutPlan, exactly, loadApp, mondayWeeksAgo, noHorizontalScroll, openFresh, openPage, openWorkoutTab, planTabs, pressRir, putSessions, putStore, readStored, reloadApp, seedStored, SHOTS, synced, todayIso, workoutDay, EXERCISES_SCHEMA_VERSION, WORKOUT_PLANS_SCHEMA_VERSION, WORKOUT_SESSIONS_SCHEMA_VERSION } from './_driver.mjs'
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
assert(await card('Bloco A').locator('.block-card-meta').first().textContent() === '8 semanas', 'which lasts 8 weeks, as long as an accessory’s run')
assert(await blocks.getByText('Ainda não começaste. Usa “Começar aqui” no primeiro bloco.').count() === 1, 'a cycle not started says how to start it')
assert(await page.getByRole('button', { name: 'Remover bloco' }).count() === 0, 'the only block cannot be removed')
assert(await names(await workoutDay(page, 'Upper A')) === UPPER_A, 'Upper A comes filled from the template')
const light = () => page.getByRole('checkbox', { name: /^Semana leve/ })
assert(await page.getByLabel(/^RIR da semana/).count() === 0, 'a block has no RIR target per week: each Role has its own')
assert(!(await light().isChecked()), 'and Bloco A starts not light')

await blocks.getByRole('button', { name: 'Novo bloco', exact: true }).click()
assert((await blocks.locator('.block-card-name').allTextContents()).join('|') === 'Bloco A|Bloco B', 'Novo bloco adds Bloco B')
assert(await card('Bloco B').getAttribute('aria-pressed') === 'true', 'and selects it')
assert(!(await light().isChecked()), 'copying the block it came from, not light')
const upperB = await workoutDay(page, 'Upper A')
assert(await names(upperB) === UPPER_A, 'and its days, with the same exercises')
await upperB.getByRole('button', { name: 'Remover Standing Barbell Curls de Upper A' }).click()
await addExercise(upperB, 'Cable Curls')
assert((await names(upperB)).endsWith('Dumbbell Lateral Raises|Cable Curls · novo'), 'an exercise not in the block before is marked novo')
assert(await upperB.locator('.planned-new').count() === 1, 'and only that one')
await light().check()
assert(await light().isChecked(), 'Semana leve makes Bloco B a light block')
await page.getByLabel('Semanas de Bloco B').fill('4')
assert(await light().isChecked(), 'and changing its weeks keeps it light')
await page.screenshot({ path: `${SHOTS}/blocks-plan-desktop.png`, fullPage: true })

await card('Bloco A').click()
assert(await names(await workoutDay(page, 'Upper A')) === UPPER_A, 'selecting Bloco A shows its own days, unchanged')
await page.getByLabel('Semanas de Bloco A').fill('1')
assert(!(await light().isChecked()), 'Bloco A stays not light')
await page.getByRole('button', { name: 'Começar aqui' }).click()
assert(await card('Bloco A').getAttribute('aria-current') === 'true', 'Começar aqui makes Bloco A the current block')
assert((await card('Bloco A').locator('.block-card-meta').allTextContents()).join('|') === '1 semana|Semana 1 de 1', 'in its week 1')
assert(await blocks.getByText('Ainda não começaste.', { exact: false }).count() === 0, 'and the not-started line goes')
assert(await (await workoutDay(page, 'Upper A')).locator('.run-line').count() === 8, 'the current block’s days show each Exercise’s run line')
await card('Bloco B').click()
assert(await (await workoutDay(page, 'Upper A')).locator('.run-line').count() === 0, 'and a block not being trained shows none')
await workoutDay(page, 'Lower A')
await card('Bloco A').click()
assert(await page.getByRole('navigation', { name: 'Dias de Bloco A' }).getByRole('button', { name: 'Lower A', exact: true }).getAttribute('aria-current') === 'page', 'switching block keeps the day position selected')
await card('Bloco B').click()
await workoutDay(page, 'Upper A')

await openWorkoutTab(page, 'Registo')
assert(await startCard().locator('.block-line').textContent() === 'Bloco A · semana 1 de 1', 'Registo names the block and week')
assert((await startButtons()).join('|') === 'Começar Upper A|Lower A|Upper B|Lower B|Treino livre', 'and starts from the current block’s days')
assert(await page.getByRole('region', { name: 'Novo bloco' }).count() === 0, 'the cycle’s first week has no new-block notice')

const startedOnA = (await readStored(page)).workoutPlans
const onB = { ...startedOnA.plans[0], start: { ...startedOnA.plans[0].start, blockId: startedOnA.plans[0].blocks[1].id } }
await putStore(page, URL, 'workoutPlans', { ...startedOnA, plans: [onB] })
await loadApp(page, `${URL}#treino/${mondayWeeksAgo(1)}`)
await openWorkoutTab(page, 'Registo')
assert(await startCard().locator('.block-line').textContent() === 'Bloco B · leve', 'a date before the Cycle Start names the block the cycle starts on, not the first block, with no week')
await putStore(page, URL, 'workoutPlans', startedOnA)
await loadApp(page, `${URL}#treino`)
await openWorkoutTab(page, 'Registo')

const stored = await readStored(page)
const plans = stored.workoutPlans
assert(plans.version === WORKOUT_PLANS_SCHEMA_VERSION && plans.plans[0].blocks.map((b) => b.light).join() === 'false,true' && !('rir' in plans.plans[0].blocks[0]), `Bloco B is stored light (got ${JSON.stringify(plans.plans[0].blocks.map((b) => b.light))})`)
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
assert(await startCard().locator('.block-line').textContent() === 'Bloco B · semana 1 de 4 · leve', 'Registo names Bloco B, its week 1, and that it is light')
assert((await startButtons()).join('|') === 'Começar Lower A|Upper A|Upper B|Lower B|Treino livre', 'the rotation carries into Bloco B: after Upper A comes Lower A')
await page.screenshot({ path: `${SHOTS}/blocks-registo-desktop.png`, fullPage: true })
await page.setViewportSize({ width: 390, height: 844 })
assert(await noHorizontalScroll(page, []), 'Registo with the notice has no horizontal scroll at 390 px')
await page.screenshot({ path: `${SHOTS}/blocks-registo-mobile.png`, fullPage: true })
await startCard().getByRole('button', { name: 'Upper A', exact: true }).click()
const session = page.getByRole('region', { name: 'Upper A', exact: true })
assert((await session.locator('.lift-name').allTextContents()).at(-1) === 'Cable Curls', 'starting Upper A logs Bloco B’s exercises')
assert(await session.getByLabel('Kg da série 1 de Flat Barbell Bench Press').inputValue() === '60', 'the bench press is suggested from the last time it was done')
assert(await session.getByLabel('Repetições da série 1 de Flat Barbell Bench Press').inputValue() === '6', 'in light Bloco B the bench press aims at RIR 4: the 7 done on target at RIR 2, plus one, minus two')
const liftNote = (name) => session.getByRole('group', { name }).locator('.lift-note').textContent()
assert((await liftNote('Flat Barbell Bench Press')).endsWith('Última: 60 kg × 7 · RIR 2, alvo 2. Semana leve: alvo RIR 4. Faz 6 com 60 kg.'), `the reason line names the logged RIR, the target and the light week’s target (got ${await liftNote('Flat Barbell Bench Press')})`)
assert((await liftNote('Cable Press-Downs')).endsWith('Última: 20 kg × 12 · RIR 1, alvo 0–3. Semana leve: alvo RIR 2–5. Faz 11 com 20 kg.'), `a session that kept no target is read against Isolamento’s 0–3, then two reps come off for the light week (got ${await liftNote('Cable Press-Downs')})`)
const targetChips = async (name) => {
  let green = []
  await pressRir(page, session.getByRole('button', { name: `RIR de ${name}` }), async () => { green = await page.locator('.rir-dial .rir-target').allTextContents() })
  return green
}
assert((await targetChips('Flat Barbell Bench Press')).join(' ') === '4', 'the bench press’s RIR dial marks its light target, RIR 4')
assert((await targetChips('Cable Curls')).join(' ') === '2 3 4 5+' && (await session.getByRole('group', { name: 'Cable Curls' }).locator('.lift-target').textContent()).endsWith('· alvo RIR 2–5'), 'Cable Curls, new with no history, names and marks Isolamento’s light target 2–5')
assert((await session.getByRole('group', { name: 'Flat Barbell Bench Press' }).locator('.lift-target').textContent()).includes('· alvo RIR 4'), 'and its plan line names it')
const started = (await readStored(page)).workoutSessions
const pressDownsOnly = { ...started.sessions[1], exercises: started.sessions[1].exercises.filter((e) => e.exerciseId === pressDowns) }
assert(JSON.stringify(pressDownsOnly.exercises[0].target) === '{"kg":20,"reps":11,"rir":2,"rirMax":5,"light":true}', `an Isolamento exercise keeps its light RIR Target 2–5, marked light (got ${JSON.stringify(pressDownsOnly.exercises[0].target)})`)
await putStore(page, URL, 'workoutSessions', { ...started, sessions: [started.sessions[0], pressDownsOnly] })
await reloadApp(page)
assert((await targetChips('Cable Press-Downs')).join(' ') === '2 3 4 5+', 'its RIR dial marks every RIR from 2 to 5 or more')
assert((await liftNote('Cable Press-Downs')).endsWith('Semana leve: alvo RIR 2–5. Faz 11 com 20 kg.'), 'the saved reason is still shown after a reload')
const { reason: _saved, ...unreasoned } = pressDownsOnly.exercises[0]
await putStore(page, URL, 'workoutSessions', { ...started, sessions: [started.sessions[0], { ...pressDownsOnly, exercises: [unreasoned] }] })
await reloadApp(page)
assert(!(await liftNote('Cable Press-Downs')).includes('Última'), 'a session saved without a reason shows none, and the card does not rebuild one')
await putStore(page, URL, 'workoutSessions', { ...started, sessions: [started.sessions[0], pressDownsOnly] })
await reloadApp(page)

await openWorkoutTab(page, 'Plano de treino')
assert(await card('Bloco B').getAttribute('aria-current') === 'true', 'the plan marks Bloco B as current')
assert(await noHorizontalScroll(page, []), 'Plano de treino with two blocks has no horizontal scroll at 390 px')
await page.screenshot({ path: `${SHOTS}/blocks-plan-mobile.png`, fullPage: true })

const REMOVE_B = 'Remover o Bloco B e os seus dias? Os treinos registados ficam.'
confirmNext(page, REMOVE_B, { accept: false })
await page.getByRole('button', { name: 'Remover bloco' }).click()
assert((await blocks.locator('.block-card-name').allTextContents()).join('|') === 'Bloco A|Bloco B', 'Cancelar on the confirm keeps Bloco B')
confirmNext(page, REMOVE_B, { accept: true })
await page.getByRole('button', { name: 'Remover bloco' }).click()
assert((await blocks.locator('.block-card-name').allTextContents()).join('|') === 'Bloco A', 'Remover bloco removes the selected block')
assert(await page.getByRole('button', { name: 'Remover bloco' }).count() === 0, 'and the last one stays')
await openWorkoutTab(page, 'Registo')
assert((await page.getByRole('region', { name: 'Upper A', exact: true }).locator('.lift-note').textContent()).endsWith('Semana leve: alvo RIR 2–5. Faz 11 com 20 kg.'), 'a started session keeps its day name and its reason after the block it came from is removed')

await synced(page)
await page.close()
const { page: fresh, noErrors: freshNoErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: null })
const V4_PLANS = 4
const v4Plans = {
  version: V4_PLANS,
  plans: [{ id: 'tres', name: 'Antigo', split: 'ppf', blocks: [{ id: 'b3', name: 'Bloco A', weeks: 6, light: false, days: ['p', 'q', 'r'].map((id) => ({ id, name: id, exercises: [{ exerciseId: 'x1', role: 'main', sets: 3, reps: { min: 8, max: 12 }, weeks: null, since: null }] })) }], start: null }],
  activePlanId: 'tres',
}
await seedStored(fresh, URL, {
  exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'x1', name: 'Agachamento' }] },
  workoutPlans: v4Plans,
  workoutSessions: { version: 2, sessions: [{ id: 'old', date: mondayWeeksAgo(1), workoutDayId: 'p', exercises: [{ exerciseId: 'x1', sets: [{ reps: 5, kg: 100 }, { reps: null, kg: 100 }] }] }] },
})
await loadApp(fresh, URL + '#treino')
await openWorkoutTab(fresh, 'Plano de treino')
assert(await fresh.getByRole('button', { name: 'Criar plano' }).count() === 1 && (await planTabs(fresh)).length === 0, 'a version 4 plan, from before one run per Exercise per block, is not read: the app starts with no plan')
const keys = await fresh.evaluate(() => Object.keys(localStorage))
const aside = keys.filter((k) => k.startsWith(`${STORE_ADDRESS.workoutPlans}:unreadable:`))
assert(aside.length === 1 && (await fresh.evaluate((key) => localStorage.getItem(key), aside[0])) === JSON.stringify(v4Plans), 'its text is kept aside')
const migrated = await readStored(fresh)
assert(migrated.workoutPlans.version === V4_PLANS && migrated.workoutSessions.version === WORKOUT_SESSIONS_SCHEMA_VERSION, 'the plans stay as they were until changed, and the sessions are saved at the current version')
assert(JSON.stringify(migrated.workoutSessions.sessions[0].exercises[0].sets.map((s) => s.done)) === '[true,false]', 'a set with reps reads as done, one without as pending')
await loadApp(fresh, `${URL}#treino/${mondayWeeksAgo(1)}`)
await openWorkoutTab(fresh, 'Registo')
const dropped = fresh.locator('.session-title', { hasText: 'Dia de treino eliminado' })
await dropped.waitFor()
assert((await dropped.count()) === 1, 'a session from a dropped plan reads Dia de treino eliminado')

noErrors()
freshNoErrors()
await browser.close()
