import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { appUrl, assert, blockStorage, createWorkoutPlan, dayPick, dayPicks, loadApp, longDate, noHorizontalScroll, openFresh, openPage, openWorkoutTab, putSessions, readOnlyLine, readServerStore, readStored, reloadApp, seedStored, SHOTS, startDay, toIsoDate, daysAgo } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true, expectErrors: [], today: null })
await openFresh(page, URL)

const picker = page.getByRole('group', { name: 'Dia de treino' })
const startButton = page.getByRole('button', { name: /^Começar / })
const dateTitle = () => page.locator('.date-title').first().textContent()
const back = async (n) => {
  for (let i = 0; i < n; i++) await page.getByRole('button', { name: 'Dia anterior' }).click()
}

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
const { workoutPlans, exercises } = await readStored(page)
const [upper, lower] = workoutPlans.plans[0].blocks[0].days
const bench = exercises.exercises.find((e) => e.name === 'Flat Barbell Bench Press').id
const squat = exercises.exercises.find((e) => e.name === 'Barbell Squats').id
const doneSession = (id, ago, day, exerciseId) => ({ id, date: toIsoDate(daysAgo(ago)), workoutDayId: day.id, exercises: [{ exerciseId, sets: [{ done: true, kg: 60, reps: 7, rir: 2 }], target: { kg: 60, reps: 7, rir: 2 } }] })
await putSessions(page, URL, [doneSession('u', 2, upper, bench), doneSession('l', 5, lower, squat)])
await loadApp(page, `${URL}#treino`)
await picker.waitFor()

assert((await dayPicks(page)).join('|') === 'Upper há 2 dias|Lower há 5 dias|Full body ainda não', `Registo shows when each day was last trained (got ${(await dayPicks(page)).join('|')})`)
assert(await startButton.textContent() === 'Começar Full body', 'and selects the day not yet trained')
await dayPick(page, 'Lower').click()
assert(await startButton.textContent() === 'Começar Lower' && await dayPick(page, 'Lower').getAttribute('aria-pressed') === 'true', 'tapping a day selects it and the button follows')
assert(await page.locator('.start-row').first().textContent() !== null && (await page.locator('.start-row', { hasText: 'Barbell Squats' }).textContent()).includes('60 kg × 8'), 'the preview shows the Suggested Target the session will get')

await page.screenshot({ path: `${SHOTS}/start-picker-registo-light.png`, fullPage: true })
const targets = await page.evaluate(() => [...document.querySelectorAll('.day-pick, .day-start .primary, .day-start .link-btn')].map((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] }))
assert(targets.length === 5 && targets.every(([w, h]) => w >= 44 && h >= 44), `every target is at least 44 × 44 (got ${JSON.stringify(targets)})`)
assert(await noHorizontalScroll(page, ['.day-empty']), 'Registo has no horizontal scroll at 390 px')
await page.getByRole('button', { name: 'Mudar para modo escuro' }).click()
await page.screenshot({ path: `${SHOTS}/start-picker-registo-dark.png`, fullPage: true })
assert(await noHorizontalScroll(page, ['.day-empty']), 'nor in the dark theme')
await page.getByRole('button', { name: 'Mudar para modo floresta' }).click()
await page.getByRole('button', { name: 'Mudar para modo claro' }).click()

await back(3)
assert((await dayPicks(page)).join('|') === 'Upper ainda não|Lower há 2 dias|Full body ainda não', `on a past date the days count from that date, ignoring later sessions (got ${(await dayPicks(page)).join('|')})`)
await startButton.click()
const pastDate = toIsoDate(daysAgo(3))
assert((await readStored(page)).workoutSessions.sessions.some((s) => s.date === pastDate && s.workoutDayId === upper.id), 'and starts the session on that date')
const other = page.getByRole('button', { name: 'Outro treino neste dia' })
await other.click()
assert(await page.getByRole('heading', { name: 'Outro treino' }).count() === 1 && await picker.count() === 1, 'Outro treino neste dia opens the picker under Outro treino')
assert((await dayPicks(page))[0] === 'Upper ainda não', 'a session with no done set does not count as training the day')
await startDay(page, 'Lower')
assert((await readStored(page)).workoutSessions.sessions.filter((s) => s.date === pastDate).length === 2, 'and starts a second session that day')
await reloadApp(page)
assert((await readStored(page)).workoutSessions.sessions.filter((s) => s.date === pastDate).length === 2, 'both sessions survive a reload')

await page.getByRole('button', { name: 'Dia seguinte' }).click()
await page.getByRole('button', { name: 'Dia seguinte' }).click()
await page.getByRole('button', { name: 'Dia seguinte' }).click()
assert(await dateTitle() === longDate.format(new Date()), 'back on today')
await loadApp(page, `${URL}#treino/${toIsoDate(daysAgo(-1))}`)
await page.getByText('Dia futuro', { exact: false }).waitFor()
assert(await picker.count() === 0 && await startButton.count() === 0 && await page.getByText('Dia futuro', { exact: false }).count() === 1, 'a future date shows no picker and no start')

await loadApp(page, `${URL}#inicio`)
await page.getByRole('region', { name: 'Hoje' }).waitFor()
assert((await dayPicks(page)).join('|') === 'Upper há 2 dias|Lower há 5 dias|Full body ainda não', 'Início’s picker reads the same days')
await page.screenshot({ path: `${SHOTS}/start-picker-home-light.png`, fullPage: true })
assert(await noHorizontalScroll(page, ['.home-card']), 'Início has no horizontal scroll at 390 px')

await loadApp(page, `${URL}#treino/${pastDate}`)
await other.click()
await picker.waitFor()
await page.getByRole('navigation', { name: 'Secções' }).getByRole('button', { name: 'Início', exact: true }).click()
await page.getByRole('region', { name: 'Hoje' }).getByRole('button', { name: /^Começar / }).click()
await page.getByRole('navigation', { name: 'Treino' }).waitFor()
assert(await other.count() === 1 && await picker.count() === 0,'a start from Início closes the picker Outro treino neste dia left open in Registo')
noErrors()

const desktop = await openPage(browser, { mobile: false, expectErrors: [], today: null })
await openFresh(desktop.page, URL)
await openWorkoutTab(desktop.page, 'Plano de treino')
await createWorkoutPlan(desktop.page, { name: 'Força', days: 3 })
await loadApp(desktop.page, `${URL}#inicio`)
await desktop.page.getByRole('region', { name: 'Hoje' }).waitFor()
await desktop.page.screenshot({ path: `${SHOTS}/start-picker-home-desktop.png`, fullPage: true })
assert(await noHorizontalScroll(desktop.page, ['.home-card']), 'Início has no horizontal scroll at 1280 px')
await openWorkoutTab(desktop.page, 'Registo')
await desktop.page.screenshot({ path: `${SHOTS}/start-picker-registo-desktop.png`, fullPage: true })
desktop.noErrors()

const fixture = JSON.parse(readFileSync('e2e/fixtures/treino-backup.json', 'utf8'))
const readOnly = await openPage(browser, { mobile: true, acceptDownloads: true, expectErrors: [], today: null })
await seedStored(readOnly.page, URL, fixture.stores)
await blockStorage(readOnly.page)
for (const hash of ['#treino/2026-05-02', '#inicio']) {
  await loadApp(readOnly.page, URL + hash)
  await readOnlyLine(readOnly.page).waitFor()
  const group = readOnly.page.getByRole('group', { name: 'Dia de treino' })
  await group.waitFor()
  const buttons = [...(await group.getByRole('button').all()), ...(await readOnly.page.getByRole('button', { name: /^Começar |^Treino livre$/ }).all())]
  const disabled = await Promise.all(buttons.map((b) => b.isDisabled()))
  assert(buttons.length === 5 && disabled.every(Boolean), `read-only access shows the picker on ${hash} with every button disabled (got ${disabled.join()})`)
}
const stored = await readServerStore(readOnly.page, URL, 'workoutSessions')
assert(stored.sessions.length === fixture.stores.workoutSessions.sessions.length, 'and writes nothing')
readOnly.noErrors()
await browser.close()
