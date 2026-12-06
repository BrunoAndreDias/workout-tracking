import { chromium } from 'playwright'
import { addMonths, monthOf } from '../src/domain/calendar.ts'
import { addDays } from '../src/domain/dates.ts'
import { appUrl, assert, createWorkoutPlan, longDate, noHorizontalScroll, openFresh, openPage, openWorkoutTab, reloadApp, SHOTS, todayIso } from './_driver.mjs'
const URL = appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { mobile: true })
await openFresh(page, URL + '#treino')

const today = todayIso()
const logged = addDays(today, -2)
const empty = addDays(today, -3)
const dayLabel = (iso) => longDate.format(new Date(`${iso}T12:00:00`))
const monthTitle = (iso) => {
  const name = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' }).format(new Date(`${iso}T12:00:00`))
  return name.charAt(0).toUpperCase() + name.slice(1)
}
const stepper = page.getByRole('region', { name: 'Data do treino' })
const opener = stepper.getByRole('button', { name: /abrir calendário$/ })
const dialog = page.getByRole('dialog')
const cell = (iso) => dialog.getByRole('button', { name: new RegExp(`^${dayLabel(iso)}(,|$)`) })

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await openWorkoutTab(page, 'Registo')
await stepper.getByRole('button', { name: 'Dia anterior' }).click()
await stepper.getByRole('button', { name: 'Dia anterior' }).click()
await page.getByRole('button', { name: 'Começar Push' }).click()
const bench = page.getByRole('group', { name: 'Flat Barbell Bench Press' })
await bench.getByLabel('Repetições da série 1').fill('8')
await page.getByRole('button', { name: 'Série 1 de Flat Barbell Bench Press feita' }).click()
await page.getByRole('button', { name: 'No fim do treino: Bem' }).click()
await stepper.getByRole('button', { name: 'Dia anterior' }).click()
await page.getByRole('button', { name: 'Treino livre' }).click()
await stepper.getByRole('button', { name: 'Voltar a hoje' }).click()
await reloadApp(page)

assert(await opener.getAttribute('aria-label') === `${dayLabel(today)}, abrir calendário`, 'the date heading is the button that opens the calendar')
await opener.click()
await dialog.waitFor()
assert(await dialog.getByRole('heading', { name: monthTitle(today) }).count() === 1, `the calendar opens on the month of the shown date, ${monthTitle(today)}`)
assert(await page.getByRole('dialog', { name: monthTitle(today) }).count() === 1, 'the dialog is named after the month it shows')
assert(await dialog.getByRole('table', { name: monthTitle(today) }).count() === 1, 'the month grid is named after the month')
assert(await cell(today).getAttribute('aria-current') === 'date', 'today is marked as the current date')
assert(await cell(today).getAttribute('aria-pressed') === 'true', 'the shown date is pressed')
assert(await noHorizontalScroll(page), 'the calendar has no horizontal scroll at 390 px')
await page.screenshot({ path: `${SHOTS}/calendar-month.png` })

if (monthOf(logged) !== monthOf(today)) await dialog.getByRole('button', { name: 'Mês anterior' }).click()
const marked = cell(logged)
assert(await marked.getAttribute('aria-label') === `${dayLabel(logged)}, Push · no fim: Bem`, 'a date with a session names its Workout Day and end feel')
assert(await marked.locator('.calendar-mark').textContent() === 'Push', 'the marked date shows the Workout Day')
if (monthOf(empty) === monthOf(logged)) {
  assert(await cell(empty).getAttribute('aria-label') === dayLabel(empty), 'a session with no done set adds nothing to its date')
  assert(await cell(empty).locator('.calendar-mark').count() === 0, 'a session with no done set marks nothing')
}
const list = dialog.getByRole('region', { name: `Treinos de ${monthTitle(logged).split(' ')[0].toLowerCase()}` })
assert(await list.getByRole('button').count() === 1, 'the month lists its one session')
assert((await list.getByRole('button').textContent()).endsWith('Push · no fim: Bem'), 'the listed session reads its Workout Day and end feel')

if (monthOf(logged) !== monthOf(today)) await dialog.getByRole('button', { name: 'Este mês' }).click()
await dialog.getByRole('button', { name: 'Mês seguinte' }).click()
const next = addMonths(monthOf(today), 1)
await dialog.getByRole('heading', { name: monthTitle(next) }).waitFor()
assert(await cell(next).isDisabled(), 'a future date cannot be picked')
assert(await dialog.locator('.calendar-day:not(:disabled)').count() === 0, 'no date of next month can be picked')
assert(await dialog.getByText('Sem treinos neste mês.').count() === 1, 'a future month shows no sessions')
await dialog.getByRole('button', { name: 'Este mês' }).click()
await dialog.getByRole('heading', { name: monthTitle(today) }).waitFor()
assert(await dialog.evaluate((d) => d.contains(document.activeElement)), 'keyboard focus stays in the calendar after Este mês')
if (monthOf(addDays(today, 1)) === monthOf(today)) {
  assert(await cell(addDays(today, 1)).isDisabled(), 'tomorrow cannot be picked')
}

await page.keyboard.press('Escape')
await dialog.waitFor({ state: 'detached' })
assert(await page.locator('.date-title').textContent() === dayLabel(today), 'closing the calendar keeps the date')

await opener.click()
if (monthOf(logged) !== monthOf(today)) await dialog.getByRole('button', { name: 'Mês anterior' }).click()
await cell(logged).click()
await dialog.waitFor({ state: 'detached' })
assert(await page.locator('.date-title').textContent() === dayLabel(logged), 'picking a marked date opens it')
assert(await page.getByRole('region', { name: 'Push', exact: true }).count() === 1, 'the picked date shows its Push session')
assert(page.url().endsWith(`#treino/${logged}`), 'the picked date is in the URL')

await opener.click()
await dialog.getByRole('button', { name: 'Fechar', exact: true }).click()
await dialog.waitFor({ state: 'detached' })
assert(await page.locator('.date-title').textContent() === dayLabel(logged), 'Fechar closes the calendar on the same date')

noErrors()
await browser.close()
