import { chromium } from 'playwright'
import { appUrl, assert, createWorkoutPlan, FIXED_TODAY, openFresh, openPage, openWorkoutTab, SHOTS } from './_driver.mjs'
const URL = appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { today: null, mobile: true, expectErrors: [] })
const noon = new Date(`${FIXED_TODAY}T12:00:00`)
await page.clock.install({ time: noon })
await openFresh(page, URL)

const BENCH = 'Flat Barbell Bench Press'
const bar = page.getByRole('region', { name: 'Descanso' })
const time = bar.locator('.rest-time')
const shows = async (text, what) => {
  await page.clock.runFor(20)
  const got = (await time.count()) === 0 ? null : await time.textContent()
  assert(got === text, `${what} (got ${got})`)
}

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await openWorkoutTab(page, 'Registo')

async function startPush() {
  await page.getByRole('button', { name: 'Começar Push' }).click()
  const bench = page.getByRole('region', { name: 'Push', exact: true }).getByRole('group', { name: BENCH })
  for (const n of [1, 2, 3]) await bench.getByLabel(`Repetições da série ${n} de ${BENCH}`).fill('8')
  return (n) => bench.getByRole('button', { name: `Série ${n} de ${BENCH} feita` })
}

const set = await startPush()
await page.clock.pauseAt(new Date(noon.getTime() + 60 * 60_000))
await shows(null, 'no rest bar before a set is ticked')

await set(1).click()
await shows('3:00', 'ticking a Principal set starts a 3:00 rest, the Role the plan day gives it')
assert((await bar.locator('.rest-name').textContent()) === `Descanso · ${BENCH}`, 'the bar names the Exercise it rests from')
assert((await bar.locator('[aria-live="polite"]').count()) === 1, 'the countdown region is a polite live region')
for (const name of ['Menos 15 segundos', 'Mais 15 segundos', 'Saltar']) {
  const box = await bar.getByRole('button', { name }).boundingBox()
  assert(box !== null && box.height >= 44 && box.width >= 44, `${name} is a 44 px touch target`)
}
await page.screenshot({ path: `${SHOTS}/rest-timer-counting.png` })

await page.clock.runFor(15_000)
await shows('2:45', 'the countdown runs from the end instant: 15 s later it reads 2:45')
await bar.getByRole('button', { name: 'Mais 15 segundos' }).click()
await shows('3:00', '+15 adds 15 s to this rest')
await bar.getByRole('button', { name: 'Menos 15 segundos' }).click()
await bar.getByRole('button', { name: 'Menos 15 segundos' }).click()
await shows('2:30', '−15 takes 15 s off this rest')
await bar.getByRole('button', { name: 'Saltar' }).click()
await shows(null, 'Saltar dismisses the rest')

await set(2).click()
await shows('3:00', 'ticking another set starts a new rest')
await set(1).click()
await shows('3:00', 'un-ticking a set that did not start the rest leaves it running')
await set(2).click()
await shows(null, 'un-ticking the set that started the rest cancels it')

await set(2).click()
await page.clock.runFor(180_000)
await shows('Vai!', 'at zero the bar says Vai!')
assert(await bar.evaluate((el) => el.classList.contains('rest-ended')), 'the ended bar takes the accent colour')
await page.screenshot({ path: `${SHOTS}/rest-timer-ended.png` })
await page.clock.runFor(4_000)
await shows(null, 'a few seconds after the end the bar hides itself')

await page.getByRole('button', { name: 'Dia anterior' }).click()
const pastSet = await startPush()
await pastSet(1).click()
await shows(null, 'ticking a set in a session of an earlier date starts no rest')

noErrors()
await browser.close()
