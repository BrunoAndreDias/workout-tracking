import { chromium } from 'playwright'
import { addDays } from '../src/domain/dates.ts'
import { appUrl, assert, confirmNext, createWorkoutPlan, FIXED_TODAY, loadApp, noHorizontalScroll, openFresh, openPage, openWorkoutTab, putSessions, readStored, reloadApp, SHOTS, skipRest, startDay } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { today: FIXED_TODAY, mobile: true, expectErrors: [] })
await openFresh(page, URL + '#treino')

const BENCH = 'Flat Barbell Bench Press'
const ROWS = 'Bent Over Barbell Rows'
const PULL_UPS = 'Pull-Ups'
const stepper = page.getByRole('region', { name: 'Data do treino' })
const more = page.getByRole('button', { name: 'Mais', exact: true })
const dockButton = page.getByRole('button', { name: /^Série \d+ feita$/ })
const rest = page.getByRole('region', { name: 'Descanso', exact: true })
const count = () => page.locator('.focus-count').textContent()
const storedSessions = async () => (await readStored(page)).workoutSessions.sessions
const kgOf = (name, set) => page.getByLabel(`Kg da série ${set} de ${name}`)
const repsOf = (name, set) => page.getByLabel(`Repetições da série ${set} de ${name}`)
const figures = async (name, set) => `${await kgOf(name, set).inputValue()} × ${await repsOf(name, set).inputValue()}`
const label = () => page.locator('.focus-set-label').textContent()
const segments = () => page.locator('.focus-segs .seg').evaluateAll((els) => els.map((e) => e.className.replace('seg', '').trim() || 'pending').join(' '))
const queueRow = (name) => page.locator('.queue-row').filter({ has: page.getByText(name, { exact: true }) })
const queueNames = (section) => page.getByRole('region', { name: section, exact: true }).locator('.queue-name').allTextContents()
const targetsOk = async () => {
  const sizes = await page.locator('.focus-session button, .focus-session input').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent, ...e.getBoundingClientRect().toJSON() })))
  return sizes.filter((s) => s.width < 44 || s.height < 44).map((s) => `${s.name} ${Math.round(s.width)}×${Math.round(s.height)}`)
}

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await openWorkoutTab(page, 'Registo')
const { workoutPlans, exercises } = await readStored(page)
const [upper] = workoutPlans.plans[0].blocks[0].days
const idOf = (name) => exercises.exercises.find((e) => e.name === name).id
const lifted = (week, kg, reps) => ({ id: `u${week}`, date: addDays(FIXED_TODAY, -7 * week), workoutDayId: upper.id, exercises: [{ exerciseId: idOf(BENCH), sets: reps.map((r) => ({ done: true, kg, reps: r, rir: 2 })) }] })
const loads = [55, 57.5, 60, 60, 62.5, 62.5, 65, 65, 67.5]
await putSessions(page, URL, loads.map((kg, i) => lifted(9 - i, kg, i === loads.length - 1 ? [8, 7, 6] : [8, 8, 8])))
await loadApp(page, `${URL}#treino`)
await openWorkoutTab(page, 'Registo')

await startDay(page, 'Upper')
const upperSession = page.getByRole('region', { name: 'Upper', exact: true })
assert(await upperSession.getByRole('group', { name: BENCH }).count() === 1 && await label() === 'Série 1 de 3', 'starting Upper with nine weeks of history shows the first Exercise’s name and Série 1 de 3')
assert(await figures(BENCH, 1) === '67,5 × 7' && await dockButton.textContent() === 'Série 1 feita', 'its exact suggested kg and reps are the large figures, and the dock says Série 1 feita')
const aim = await page.locator('.focus-card .lift-last').textContent()
assert(aim === 'Última vez 67,5 kg × 8, 7, 6' && await page.locator('.focus-card .lift-badge').textContent() === '+1 rep', `the card keeps Última vez and the difference badge (got ${aim})`)
assert(await page.locator('.focus-card .lift-today').count() === 0 && await page.getByText('67,5 kg × 7').count() === 0, 'and the target is no longer written out beside the figures')
const dockBox = await page.locator('.focus-dock').boundingBox()
const kgBox = await kgOf(BENCH, 1).boundingBox()
assert((await page.evaluate(() => window.scrollY)) === 0 && dockBox.y + dockBox.height <= 844 && kgBox.y + kgBox.height < dockBox.y, 'the name, the figures and the button are on screen at 390 × 844 without scrolling')
assert(await segments() === 'seg-current pending pending', 'a line of segments beside Série 1 de 3 shows one current set and two pending')
await page.screenshot({ path: `${SHOTS}/focus-view-set.png` })
assert(await noHorizontalScroll(page, []), 'the focus view has no horizontal scroll at 390 px')
assert((await targetsOk()).length === 0, `every tap target is 44 × 44 px or more (small: ${(await targetsOk()).join(', ')})`)
assert(await page.locator('.set-row, .set-tick, .sets-done').count() === 0 && await page.getByRole('button', { name: 'Adicionar', exact: true }).count() === 0 && await upperSession.getByText('séries feitas').count() === 0, 'no set row, row tick, bottom counter or bottom Adicionar shows')
assert((await page.locator('.focus-bar').textContent()).includes('0/24'), 'the count is in the top bar')

await page.getByRole('button', { name: 'Mais kg' }).click()
assert(await kgOf(BENCH, 1).inputValue() === '70', '+ on kg at 67,5 kg gives 70 with the default bands')
await page.getByRole('button', { name: 'Menos repetições' }).click()
assert(await repsOf(BENCH, 1).inputValue() === '6', '− on reps at 7 gives 6')
const stored1 = (await storedSessions()).find((s) => s.date === FIXED_TODAY).exercises[0].sets
assert(JSON.stringify(stored1.map((s) => [s.kg, s.reps])) === '[[70,6],[70,6],[70,6]]', `and the two later pending sets follow (got ${JSON.stringify(stored1.map((s) => [s.kg, s.reps]))})`)
await page.getByRole('button', { name: 'Menos kg' }).click()
assert(await kgOf(BENCH, 1).inputValue() === '67,5', '− on kg steps back down the same band')
await kgOf(BENCH, 1).fill('72,1234')
assert((await (await storedSessions()).find((s) => s.date === FIXED_TODAY).exercises[0].sets[0].kg) === 72.12, 'typing a kg with more than two decimals rounds it to 72,12 as before')
await kgOf(BENCH, 1).blur()
assert(await kgOf(BENCH, 1).inputValue() === '72,12', 'and the figure reads the rounded kg')
await kgOf(BENCH, 1).fill('67,5')
await repsOf(BENCH, 1).fill('7')
await kgOf(BENCH, 1).blur()
assert(await figures(BENCH, 1) === '67,5 × 7', 'a typed kg and reps put the figures back at 67,5 × 7')
assert(await page.locator('input[inputmode="decimal"]').count() === 1 && await kgOf(BENCH, 1).getAttribute('inputmode') === 'decimal', 'the kg figure opens the decimal keyboard')

await dockButton.click()
const afterTick = (await storedSessions()).find((s) => s.date === FIXED_TODAY).exercises[0].sets
assert(JSON.stringify(afterTick.map((s) => [s.done, s.kg, s.reps])) === '[[true,67.5,7],[false,67.5,7],[false,67.5,7]]', `Série 1 feita marks the set done with the kg and reps shown (got ${JSON.stringify(afterTick.map((s) => [s.done, s.kg, s.reps]))})`)
await rest.waitFor()
assert(await rest.locator('.rest-time').textContent() === '3:00', 'the Rest starts with the Principal’s 3:00')
assert(await label() === 'A seguir · Série 2 de 3' && await figures(BENCH, 2) === '67,5 × 7' && await segments() === 'seg-done seg-current pending', 'and the card shows set 2 under A seguir, with the segments done, current and pending')
assert(await rest.locator('.rest-next').count() === 0 && await count() === '1/24', 'the Rest no longer repeats the next set in the dock')
await page.screenshot({ path: `${SHOTS}/focus-view-resting.png` })
assert(await noHorizontalScroll(page, []), 'the focus view has no horizontal scroll at 390 px while resting')
const dock = await page.locator('.focus-dock').boundingBox()
assert(dock.y + dock.height === 844, 'the dock sits at the bottom edge')
for (const name of ['Menos 15 segundos', 'Mais 15 segundos', 'Saltar']) {
  const box = await rest.getByRole('button', { name }).boundingBox()
  assert(box !== null && box.width >= 44 && box.height >= 44, `${name} is a 44 px target in the dock`)
}
await rest.getByRole('button', { name: 'Mais 15 segundos' }).click()
await rest.getByRole('button', { name: 'Menos 15 segundos' }).click()
await skipRest(page)
assert(await dockButton.textContent() === 'Série 2 feita', 'Saltar brings the button back at once, for set 2')

assert((await queueNames('A seguir')).slice(0, 3).join('|') === `${ROWS}|Standing Overhead Barbell Press|${PULL_UPS}` && await page.locator('.queue-row-first').count() === 1 && await page.locator('.queue-row').first().evaluate((e) => e.classList.contains('queue-row-first')), 'A seguir lists the others in session order, the first row raised')
assert(await queueRow(ROWS).textContent() === `${ROWS}Principal3 séries` && await queueRow(PULL_UPS).textContent() === `${PULL_UPS}Secundário3 séries`, 'each row has its name, its Role and its sets')
await queueRow(PULL_UPS).click()
assert(await upperSession.getByRole('group', { name: PULL_UPS }).count() === 1 && await label() === 'Série 1 de 3', 'tapping Pull-Ups in the list makes it the current Exercise')
assert(await queueRow(BENCH).textContent() === `${BENCH}Principal1/3 · a meio`, 'and the first Exercise shows in the list as 1/3 · a meio')
await reloadApp(page)
await more.waitFor()
assert(await upperSession.getByRole('group', { name: PULL_UPS }).count() === 1 && await queueRow(BENCH).textContent() === `${BENCH}Principal1/3 · a meio`, 'after a reload both are as they were')

await queueRow(BENCH).click()
assert(await label() === 'Série 2 de 3' && await dockButton.textContent() === 'Série 2 feita', 'tapping the first Exercise back brings its next set')
await dockButton.click()
await skipRest(page)
await dockButton.click()
assert(await label() === 'A seguir · Série 1 de 3' && await upperSession.getByRole('group', { name: ROWS }).count() === 1, 'ticking its last set moves on to the first row of A seguir')
await skipRest(page)
assert(await count() === '3/24' && await queueNames('Feitos').then((n) => n.join('|')) === BENCH, 'the finished Exercise is under Feitos')
const feito = await queueRow(BENCH).locator('.queue-sub').textContent()
assert(feito === '67,5 kg × 7 · 7 · 7', `with its exact sets (got ${feito})`)
await queueRow(BENCH).click()
const benchRow = page.getByRole('button', { name: `Série 3 de ${BENCH} feita` })
assert(await benchRow.getAttribute('aria-pressed') === 'true' && await label() === '3/3 séries feitas', 'tapping it makes it current again, with its sets to correct')
await benchRow.click()
assert(await benchRow.count() === 0 && await label() === 'Série 3 de 3' && await count() === '2/24', 'un-ticking a set makes it pending, and it is the current set again')
assert((await storedSessions()).find((s) => s.date === FIXED_TODAY).exercises[0].sets[2].done === false, 'the un-tick is stored')
await dockButton.click()
await skipRest(page)
assert(await count() === '3/24', 'and the dock ticks it again')
await page.screenshot({ path: `${SHOTS}/focus-view-done.png` })

await more.click()
confirmNext(page, 'Eliminar o treino “Upper”?', { accept: true })
await page.getByRole('menuitem', { name: 'Eliminar treino' }).click()
await stepper.waitFor()

noErrors()
await browser.close()
