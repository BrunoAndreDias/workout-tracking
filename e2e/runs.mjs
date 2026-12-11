import { chromium } from 'playwright'
import { appUrl, assert, createWorkoutPlan, mondayWeeksAgo, noHorizontalScroll, openFresh, openPage, openWorkoutTab, putSessions, putStore, readStored, reloadApp, SHOTS, swapExercise, todayIso, workoutDay } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: null })
await openFresh(page, URL + '#treino')

const notice = page.getByRole('region', { name: 'Exercícios a rever' })
const noticeRows = () => notice.locator('.run-row > span:first-child').allTextContents()
const row = (day, name) => day.locator('.planned', { has: page.locator('.planned-name', { hasText: new RegExp(`^${name}`) }) })
const plannedOn = (stored, id) => stored.workoutPlans.plans[0].blocks[0].days.filter((d) => d.exercises.some((p) => p.exerciseId === id)).map((d) => d.name)
const runOf = (stored, id) => stored.workoutPlans.plans[0].blocks[0].runs.find((r) => r.exerciseId === id) ?? null

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { days: 3, name: null })
const created = await readStored(page)
const idOf = (name) => created.exercises.exercises.find((e) => e.name === name).id
const [bench, raises, curls] = ['Flat Barbell Bench Press', 'Dumbbell Lateral Raises', 'Standing Barbell Curls'].map(idOf)
const done = (exerciseId) => ({ exerciseId, sets: [{ done: true, kg: 20, reps: 10, rir: 2 }] })
const sessions = [8, 7, 6, 5, 4, 3, 2, 1].map((n) => ({ id: `w${n}`, date: mondayWeeksAgo(n), workoutDayId: null, exercises: [done(bench), done(raises), done(curls)] }))
const backdated = structuredClone(created.workoutPlans)
for (const r of backdated.plans[0].blocks[0].runs) if ([bench, raises, curls].includes(r.exerciseId)) r.since = mondayWeeksAgo(9)
await putStore(page, URL, 'workoutPlans', backdated)
await putSessions(page, URL, sessions)
await reloadApp(page)

await openWorkoutTab(page, 'Registo')
assert((await noticeRows()).join('|') === 'Dumbbell Lateral Raises · 8 semanas feitas|Standing Barbell Curls · 8 semanas feitas', 'after 8 training weeks the accessories are up for review, the main lift is not')
await page.screenshot({ path: `${SHOTS}/runs-registo-desktop.png`, fullPage: true })
await page.setViewportSize({ width: 390, height: 844 })
assert(await noHorizontalScroll(page, []), 'Registo with Exercícios a rever has no horizontal scroll at 390 px')
await page.screenshot({ path: `${SHOTS}/runs-registo-mobile.png`, fullPage: true })

await openWorkoutTab(page, 'Plano de treino')
const push = await workoutDay(page, 'Push')
assert(await row(push, 'Dumbbell Lateral Raises').locator('.missing-line').textContent() === 'Rever: 8 semanas feitas', 'the plan flags the due exercise in its row')
assert(await row(push, 'Flat Barbell Bench Press').locator('.run-line').textContent() === 'exercício na semana 9 · sem limite', 'and counts the main lift’s weeks with no limit')
assert(await push.getByLabel('Semanas de Flat Barbell Bench Press').inputValue() === '', 'a main lift’s weeks field is empty for no limit')
assert(await push.getByLabel('Semanas de Cable Press-Downs').inputValue() === '8', 'an accessory runs 8 weeks')
assert(await row(push, 'Cable Press-Downs').locator('.planned-fields .unit').last().textContent() === 'semanas até trocar', 'the run field reads as weeks until a swap, not the block’s weeks')
assert(await row(push, 'Cable Press-Downs').locator('.run-line').textContent() === 'exercício na semana 1 de 8', 'and one never done is in its first week')
assert(await noHorizontalScroll(page, []), 'Plano de treino with weeks fields has no horizontal scroll at 390 px')
await page.screenshot({ path: `${SHOTS}/runs-plan-mobile.png`, fullPage: true })
await page.setViewportSize({ width: 1280, height: 900 })

const midBlock = structuredClone(backdated)
midBlock.plans[0].start = { blockId: midBlock.plans[0].blocks[0].id, since: mondayWeeksAgo(2) }
await putStore(page, URL, 'workoutPlans', midBlock)
await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
assert(await row(await workoutDay(page, 'Push'), 'Dumbbell Lateral Raises').locator('.run-line').textContent() === 'exercício na semana 9 · troca no próximo bloco', 'a run done in the middle of a block waits for the block change')
await openWorkoutTab(page, 'Registo')
assert(await notice.count() === 0, 'and nothing is up for review until then')

await putStore(page, URL, 'workoutPlans', backdated)
await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
const curlLines = []
for (const name of ['Pull', 'Full body']) curlLines.push(await row(await workoutDay(page, name), 'Standing Barbell Curls').locator('.missing-line').textContent())
assert(curlLines.join('|') === 'Rever: 8 semanas feitas|Rever: 8 semanas feitas', 'an Exercise on two days shows the same run line on both, as Exercícios a rever does')
await (await workoutDay(page, 'Full body')).getByLabel('Semanas de Standing Barbell Curls').fill('12')
const pullDay = await workoutDay(page, 'Pull')
assert(await pullDay.getByLabel('Semanas de Standing Barbell Curls').inputValue() === '12', 'editing its weeks on one day changes them on the other')
assert(await row(pullDay, 'Standing Barbell Curls').locator('.run-line').textContent() === 'exercício na semana 9 de 12', 'and the other day’s run line reads the new length')
await openWorkoutTab(page, 'Registo')
assert(!(await noticeRows()).some((r) => r.startsWith('Standing Barbell Curls')), 'and Exercícios a rever no longer lists it')

await putStore(page, URL, 'workoutPlans', backdated)
await reloadApp(page)

await openWorkoutTab(page, 'Registo')
await notice.getByRole('button', { name: 'Mais 4 semanas de Dumbbell Lateral Raises' }).click()
assert((await noticeRows()).join('|') === 'Standing Barbell Curls · 8 semanas feitas', 'Mais 4 semanas takes the exercise off the list')
assert(JSON.stringify(runOf(await readStored(page), raises)) === JSON.stringify({ exerciseId: raises, weeks: 12, since: mondayWeeksAgo(9) }), 'and runs it 12 weeks')

await swapExercise(notice, 'Standing Barbell Curls', 'Standing Dumbbell Curls')
assert(await notice.count() === 0, 'Trocar swaps the last due exercise and the notice goes')
const swapped = await readStored(page)
const dumbbell = swapped.exercises.exercises.find((e) => e.name === 'Standing Dumbbell Curls').id
assert(plannedOn(swapped, dumbbell).join('|') === 'Pull|Full body', 'on every day it was planned')
assert(JSON.stringify(runOf(swapped, dumbbell)) === JSON.stringify({ exerciseId: dumbbell, weeks: 8, since: todayIso() }), 'starting its one run today, as long as the old one')
assert(plannedOn(swapped, curls).length === 0 && runOf(swapped, curls) === null, 'and the barbell curls and their run leave the plan')

await openWorkoutTab(page, 'Plano de treino')
const pull = await workoutDay(page, 'Pull')
assert(await row(pull, 'Standing Dumbbell Curls').locator('.run-line').textContent() === 'exercício na semana 1 de 8', 'the plan shows the new exercise in its first week')
await pull.getByLabel('Semanas de Standing Dumbbell Curls').fill('')
const fullBody = await workoutDay(page, 'Full body')
assert(await row(fullBody, 'Standing Dumbbell Curls').locator('.run-line').textContent() === 'exercício na semana 1 · sem limite', 'emptying its weeks on one day runs it with no limit on every day')

noErrors()
await browser.close()
