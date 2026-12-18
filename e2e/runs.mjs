import { chromium } from 'playwright'
import { appUrl, assert, closePicker, closePlanned, createWorkoutPlan, editPlanned, mondayWeeksAgo, noHorizontalScroll, openFresh, openPage, openPlanned, openWorkoutTab, pickExercise, putSessions, putStore, readStored, reloadApp, SHOTS, todayIso, workoutDay } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: null })
await openFresh(page, URL + '#treino')

const notice = page.getByRole('region', { name: 'Exercícios a rever' })
const noticeRows = async () => (await notice.locator('.run-why > span:first-child').allTextContents()).toSorted()
const noticeRow = (name) => notice.locator('.run-row', { hasText: new RegExp(`^${name} ·`) })
const row = (day, name) => day.locator('.planned', { has: page.locator('.planned-name', { hasText: new RegExp(`^${name}`) }) })
const plannedOn = (stored, id) => stored.workoutPlans.plans[0].blocks[0].days.filter((d) => d.exercises.some((p) => p.exerciseId === id)).map((d) => d.name)
const runOf = (stored, id) => stored.workoutPlans.plans[0].blocks[0].runs.find((r) => r.exerciseId === id) ?? null
const firstSection = () => page.getByRole('dialog', { name: /^(Adicionar|Trocar) exercício$/ }).locator('.panel-body section').first().getAttribute('aria-label')

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { days: 3, name: null })
const created = await readStored(page)
const idOf = (name) => created.exercises.exercises.find((e) => e.name === name).id
const [bench, raises, curls, pullUps, legCurls] = ['Flat Barbell Bench Press', 'Dumbbell Lateral Raises', 'Standing Barbell Curls', 'Pull-Ups', 'Leg Curls'].map(idOf)

const lifted = (exerciseId, kg, reps) => ({ exerciseId, sets: [{ done: true, kg, reps, rir: 2 }] })
const light = (exerciseId, kg, reps) => ({ ...lifted(exerciseId, kg, reps), target: { kg, reps, rir: 4, light: true } })
const CURLS_BY_WEEKS_AGO = { 11: 20, 10: 22, 9: 24, 8: 26, 7: 28, 5: 26, 4: 26, 3: 26, 2: 26, 1: 26 }
const weekOf = (n) => [
  lifted(bench, 60 + 12 - n, 5),
  lifted(raises, 8 + 12 - n, 12),
  ...(n === 6 ? [light(curls, 20, 5)] : CURLS_BY_WEEKS_AGO[n] ? [lifted(curls, CURLS_BY_WEEKS_AGO[n], 10)] : []),
  ...(n <= 6 ? [lifted(pullUps, null, 8)] : []),
  ...(n <= 4 ? [lifted(legCurls, 30, 10)] : []),
]
const sessions = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => ({ id: `w${n}`, date: mondayWeeksAgo(n), workoutDayId: null, exercises: weekOf(n) }))
const backdated = structuredClone(created.workoutPlans)
for (const r of backdated.plans[0].blocks[0].runs) {
  if ([bench, raises, curls, pullUps].includes(r.exerciseId)) r.since = mondayWeeksAgo(12)
  if (r.exerciseId === legCurls) r.since = mondayWeeksAgo(4)
}
await putStore(page, URL, 'workoutPlans', backdated)
await putSessions(page, URL, sessions)
await reloadApp(page)

await openWorkoutTab(page, 'Registo')
assert(
  (await noticeRows()).join('|') === 'Dumbbell Lateral Raises · Há 12 semanas|Pull-Ups · Estagnado há 5 semanas|Standing Barbell Curls · Estagnado há 5 semanas',
  `a progressing accessory comes up at its 12 weeks, a stalled one by its stall with the light week left out, and neither the climbing main lift nor one with 4 scored weeks (got ${(await noticeRows()).join('|')})`,
)
assert(await noticeRow('Pull-Ups').getByRole('button', { name: 'Trocar Pull-Ups' }).count() === 0, 'an Exercise that is Principal on one day is never offered Trocar')
assert((await noticeRow('Pull-Ups').locator('.run-hint').textContent()) === 'Principal estagnado: experimenta outra gama de repetições', 'it gets the rep-range hint instead')
assert(await noticeRow('Standing Barbell Curls').getByRole('button', { name: 'Trocar Standing Barbell Curls' }).count() === 1, 'a stalled accessory can be swapped')
await page.screenshot({ path: `${SHOTS}/runs-registo-desktop.png`, fullPage: true })
await page.setViewportSize({ width: 390, height: 844 })
assert(await noHorizontalScroll(page, []), 'Registo with Exercícios a rever has no horizontal scroll at 390 px')
await page.screenshot({ path: `${SHOTS}/runs-registo-mobile.png`, fullPage: true })

await openWorkoutTab(page, 'Plano de treino')
const upper = await workoutDay(page, 'Upper')
assert(await row(upper, 'Dumbbell Lateral Raises').locator('.missing-line').textContent() === 'Rever: há 12 semanas', 'the plan says the run is listed for its length')
assert(await row(upper, 'Flat Barbell Bench Press').locator('.run-line').textContent() === 'exercício na semana 13 · sem limite', 'and counts the main lift’s weeks with no limit')
const benchPanel = await openPlanned(upper, 'Flat Barbell Bench Press')
assert(await benchPanel.getByLabel('Semanas de Flat Barbell Bench Press').inputValue() === '' && await benchPanel.getByRole('button', { name: 'Sem limite', exact: true }).getAttribute('aria-pressed') === 'true', 'a main lift’s weeks field is empty for no limit, and Sem limite is on')
await closePlanned(benchPanel)
const pressPanel = await openPlanned(upper, 'Cable Press-Downs')
assert(await pressPanel.getByLabel('Semanas de Cable Press-Downs').inputValue() === '12', 'an accessory runs 12 weeks')
assert(await pressPanel.getByText('Semanas até rever', { exact: true }).count() === 1 && await pressPanel.getByText('conta só semanas com treino', { exact: true }).count() === 1, 'the run field reads as weeks until a review, counting only weeks with training, not the block’s weeks')
await closePlanned(pressPanel)
assert(await row(upper, 'Cable Press-Downs').locator('.run-line').textContent() === 'exercício na semana 1 de 12', 'and one never done is in its first week')
assert(await noHorizontalScroll(page, []), 'Plano de treino with weeks fields has no horizontal scroll at 390 px')
await page.screenshot({ path: `${SHOTS}/runs-plan-mobile.png`, fullPage: true })
await page.setViewportSize({ width: 1280, height: 900 })
const curlLines = []
for (const name of ['Upper', 'Full body']) curlLines.push(await row(await workoutDay(page, name), 'Standing Barbell Curls').locator('.missing-line').textContent())
assert(curlLines.join('|') === 'Rever: estagnado há 5 semanas|Rever: estagnado há 5 semanas', 'an Exercise on two days shows the same run line on both, as Exercícios a rever does')

const midBlock = structuredClone(backdated)
midBlock.plans[0].start = { blockId: midBlock.plans[0].blocks[0].id, since: mondayWeeksAgo(2) }
await putStore(page, URL, 'workoutPlans', midBlock)
await reloadApp(page)
await openWorkoutTab(page, 'Plano de treino')
assert(await row(await workoutDay(page, 'Upper'), 'Dumbbell Lateral Raises').locator('.run-line').textContent() === 'exercício na semana 13 · troca no próximo bloco', 'a run done in the middle of a block waits for the block change')
await openWorkoutTab(page, 'Registo')
assert(await notice.count() === 0, 'and a stall is judged only on the weeks before the block began, so nothing is up for review until then')

await putStore(page, URL, 'workoutPlans', backdated)
await reloadApp(page)
await openWorkoutTab(page, 'Registo')
await notice.getByRole('button', { name: 'Manter Dumbbell Lateral Raises' }).click()
assert(!(await noticeRows()).some((r) => r.startsWith('Dumbbell Lateral Raises')), 'Manter takes the exercise off the list')
assert(JSON.stringify(runOf(await readStored(page), raises)) === JSON.stringify({ exerciseId: raises, weeks: 12, since: mondayWeeksAgo(12), kept: todayIso() }), 'and stores the day it was kept on its run')
await notice.getByRole('button', { name: 'Manter Pull-Ups' }).click()
await reloadApp(page)
await openWorkoutTab(page, 'Registo')
assert((await noticeRows()).join('|') === 'Standing Barbell Curls · Estagnado há 5 semanas', 'both stay off the list after a reload')
await openWorkoutTab(page, 'Plano de treino')
assert(await row(await workoutDay(page, 'Upper'), 'Dumbbell Lateral Raises').locator('.run-line').textContent() === 'exercício na semana 13 · mantido: semana 1 de 12', 'the kept run counts its length again from today')

await openWorkoutTab(page, 'Registo')
await notice.getByRole('button', { name: 'Trocar Standing Barbell Curls' }).click()
assert((await firstSection()) === 'Outro ângulo', 'Trocar from the review list lists another angle on the same muscle first')
await pickExercise(page, 'Standing Dumbbell Curls')
assert(await notice.count() === 0, 'Trocar swaps the last due exercise and the notice goes')
const swapped = await readStored(page)
const dumbbell = swapped.exercises.exercises.find((e) => e.name === 'Standing Dumbbell Curls').id
assert(plannedOn(swapped, dumbbell).join('|') === 'Upper|Full body', 'on every day it was planned')
assert(JSON.stringify(runOf(swapped, dumbbell)) === JSON.stringify({ exerciseId: dumbbell, weeks: 12, since: todayIso() }), 'starting its one run today, as long as the old one')
assert(plannedOn(swapped, curls).length === 0 && runOf(swapped, curls) === null, 'and the barbell curls and their run leave the plan')

await openWorkoutTab(page, 'Plano de treino')
const upperAgain = await workoutDay(page, 'Upper')
assert(await row(upperAgain, 'Standing Dumbbell Curls').locator('.run-line').textContent() === 'exercício na semana 1 de 12', 'the plan shows the new exercise in its first week')
const pressDowns = await openPlanned(upperAgain, 'Cable Press-Downs')
await pressDowns.getByRole('button', { name: 'Trocar exercício', exact: true }).click()
assert((await firstSection()) === 'Mesmo movimento', 'a swap from the plan still lists the same movement first')
await page.getByRole('dialog', { name: 'Trocar exercício' }).getByRole('button', { name: 'Fechar', exact: true }).click()
await closePlanned(pressDowns)
await editPlanned(upperAgain, 'Standing Dumbbell Curls', (panel) => panel.getByLabel('Semanas de Standing Dumbbell Curls').fill(''))
await editPlanned(upperAgain, 'Standing Dumbbell Curls', async (panel) => {
  assert(await panel.getByRole('button', { name: 'Sem limite', exact: true }).getAttribute('aria-pressed') === 'true', 'Sem limite shows on')
  await panel.getByRole('button', { name: 'Mais semanas até rever', exact: true }).click()
  assert(await panel.getByLabel('Semanas de Standing Dumbbell Curls').inputValue() === '12', 'the + from no limit starts at the block’s weeks')
  await panel.getByRole('button', { name: 'Sem limite', exact: true }).click()
  assert(await panel.getByLabel('Semanas de Standing Dumbbell Curls').inputValue() === '', 'Sem limite clears the weeks')
})
const fullBody = await workoutDay(page, 'Full body')
assert(await row(fullBody, 'Standing Dumbbell Curls').locator('.run-line').textContent() === 'exercício na semana 1 · sem limite', 'emptying its weeks on one day runs it with no limit on every day')

noErrors()
await browser.close()
