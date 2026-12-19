import { chromium } from 'playwright'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { appUrl, assert, closeSheet, confirmNext, createWorkoutPlan, FIXED_TODAY, homeTitle, leaveFocus, openFresh, openLift, openPage, openSessionCard, openWorkoutTab, reloadApp, removeLastSet, removeSessionExercise, rendered, REST_RECORD_VERSION, SETTINGS_SCHEMA_VERSION, SHOTS } from './_driver.mjs'
import { openSettings } from './_settings.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page, noErrors } = await openPage(browser, { today: null, mobile: true, expectErrors: [] })
const noon = new Date(`${FIXED_TODAY}T12:00:00`)
await page.clock.install({ time: noon })
await page.addInitScript(() => {
  const device = { contexts: 0, resumes: 0, tones: 0, requests: 0, held: new Set(), session: { type: 'auto' } }
  const node = () => ({ connect: (to) => to, frequency: { value: 0 }, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, start: () => device.tones++, stop() {} })
  window.AudioContext = class {
    state = 'suspended'
    currentTime = 0
    destination = {}
    constructor() { device.contexts++ }
    resume() { device.resumes++; this.state = 'running'; return Promise.resolve() }
    createOscillator() { return node() }
    createGain() { return node() }
  }
  const wakeLock = {
    request() {
      device.requests++
      const sentinel = { released: false, release() { sentinel.released = true; device.held.delete(sentinel); return Promise.resolve() } }
      device.held.add(sentinel)
      return Promise.resolve(sentinel)
    },
  }
  Object.defineProperty(Navigator.prototype, 'wakeLock', { get: () => wakeLock })
  Object.defineProperty(Navigator.prototype, 'audioSession', { get: () => device.session })
  window.restDevice = device
})
await openFresh(page, URL + '#treino')

const BENCH = 'Flat Barbell Bench Press'
const ROWS = 'Bent Over Barbell Rows'
const bar = page.getByRole('region', { name: 'Descanso' })
const time = bar.locator('.rest-time')
const device = () => page.evaluate(() => ({ ...window.restDevice, held: window.restDevice.held.size, session: window.restDevice.session.type }))
const shows = async (text, what) => {
  await page.clock.runFor(20)
  const got = (await time.count()) === 0 ? null : await time.textContent()
  assert(got === text, `${what} (got ${got})`)
}

await openWorkoutTab(page, 'Plano de treino')
await createWorkoutPlan(page, { name: 'Força', days: 3 })
await openWorkoutTab(page, 'Registo')

const session = page.getByRole('region', { name: 'Upper', exact: true })

async function startUpper() {
  await page.getByRole('button', { name: 'Começar Upper' }).click()
  for (const name of [BENCH, ROWS]) {
    await removeLastSet(session, name)
    await removeLastSet(session, name)
    await session.getByLabel(`Repetições da série 1 de ${name}`).fill('8')
  }
}

const toggle = async (name) => {
  await openSessionCard(page, 'Upper')
  const lift = await openLift(session, name)
  const row = lift.getByRole('button', { name: `Série 1 de ${name} feita` })
  if ((await row.count()) > 0) await row.click()
  else await page.getByRole('button', { name: 'Série 1 feita', exact: true }).click()
  await closeSheet(session, name)
}
const tick = (n) => toggle(n === 1 ? BENCH : ROWS)
await startUpper()
await page.clock.pauseAt(new Date(noon.getTime() + 60 * 60_000))
await shows(null, 'no rest bar before a set is ticked')

await tick(1)
await shows('3:00', 'ticking a Principal set starts a 3:00 rest, the Role the plan day gives it')
let signals = await device()
assert(signals.contexts === 1 && signals.resumes === 1 && signals.session === 'playback', 'the tick tap makes and resumes the audio, with the silent switch overridden')
assert(signals.held === 1, 'a screen wake lock is held while the bar is up')
assert((await page.locator('.focus-set-label').textContent()) === 'A seguir · Série 1 de 1' && await session.getByRole('group', { name: ROWS }).count() === 1, 'the card above the dock shows the set that comes next, under A seguir')
assert((await bar.locator('[aria-live="polite"]').count()) === 1, 'the countdown region is a polite live region')
for (const name of ['Menos 15 segundos', 'Mais 15 segundos', 'Saltar']) {
  const box = await bar.getByRole('button', { name }).boundingBox()
  assert(box !== null && box.height >= 44 && box.width >= 44, `${name} is a 44 px touch target`)
}
await page.screenshot({ path: `${SHOTS}/rest-timer-counting.png` })
const filledBelow = (share) => {
  const fill = document.querySelector('.rest-progress-fill')
  return fill.getBoundingClientRect().width / fill.parentElement.getBoundingClientRect().width < share
}
const filled = () => bar.locator('.rest-progress-fill').evaluate((fill) => fill.getBoundingClientRect().width / fill.parentElement.getBoundingClientRect().width)
assert((await filled()) > 0.99, 'the progress line starts full')
await page.waitForFunction(filledBelow, 0.995, { polling: 100, timeout: 10_000 })
console.log('ok: the progress line drains on its own, in real time')

await page.clock.runFor(15_000)
await shows('2:45', 'the countdown runs from the end instant: 15 s later it reads 2:45')
await bar.getByRole('button', { name: 'Mais 15 segundos' }).click()
await shows('3:00', '+15 adds 15 s to this rest')
const afterNudge = await filled()
assert(Math.abs(afterNudge - 180 / 195) < 0.01, `the progress line restarts from the share left of the longer rest, 180 of 195 s (got ${afterNudge.toFixed(3)})`)
await bar.getByRole('button', { name: 'Menos 15 segundos' }).click()
await bar.getByRole('button', { name: 'Menos 15 segundos' }).click()
await shows('2:30', '−15 takes 15 s off this rest')
await page.evaluate(() => {
  for (const sentinel of window.restDevice.held) void sentinel.release()
  document.dispatchEvent(new Event('visibilitychange'))
})
await page.clock.runFor(20)
signals = await device()
assert(signals.requests === 2 && signals.held === 1, 'the wake lock is asked for again when the page comes back during a rest')
await bar.getByRole('button', { name: 'Saltar' }).click()
await shows(null, 'Saltar dismisses the rest')
signals = await device()
assert(signals.held === 0, 'the wake lock goes with the bar')
await page.clock.runFor(180_000)
assert((await device()).tones === 0, 'a rest dismissed with Saltar never beeps')

await tick(2)
await shows('3:00', 'ticking another set starts a new rest')
await tick(1)
await shows('3:00', 'un-ticking a set that did not start the rest leaves it running')
await tick(2)
await shows(null, 'un-ticking the set that started the rest cancels it')

await tick(2)
await page.clock.runFor(180_000)
await shows('Vai!', 'at zero the bar says Vai!')
assert((await device()).tones === 3, 'with Som on, the end of the rest plays a triple beep')
assert(await bar.evaluate((el) => el.classList.contains('rest-ended')), 'the ended bar takes the accent colour')
await page.screenshot({ path: `${SHOTS}/rest-timer-ended.png` })
await page.clock.runFor(4_000)
await shows(null, 'a few seconds after the end the bar hides itself')
signals = await device()
assert(signals.tones === 3 && signals.held === 0, 'the beep plays once, and the wake lock goes when the bar hides')

const restValue = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), DEVICE_ADDRESS.rest)
await tick(1)
await shows('3:00', 'a rest starts before leaving Registo')
await openWorkoutTab(page, 'Material')
await page.clock.runFor(184_000)
signals = await device()
assert(signals.tones === 6 && signals.held === 0, 'a rest that ends while Material is open beeps, then lets the screen sleep')
assert((await restValue())?.rest === null, 'and its device value is cleared without going back to Registo')
await openWorkoutTab(page, 'Registo')
await shows(null, 'back on Registo there is no bar')
await tick(1)
await tick(1)
await shows('3:00', 'a rest starts before going to Início')
await leaveFocus(page)
await page.getByRole('navigation', { name: 'Secções' }).getByRole('button', { name: 'Início', exact: true }).click()
await homeTitle(page).waitFor()
assert((await bar.count()) === 0, 'Início shows no rest bar')
await page.clock.runFor(184_000)
signals = await device()
assert(signals.tones === 9 && signals.held === 0, 'a rest that ends while Início is open beeps, then lets the screen sleep')
await openWorkoutTab(page, 'Registo')
await tick(1)

const settingsStore = () => page.evaluate((key) => localStorage.getItem(key), STORE_ADDRESS.settings)
assert((await settingsStore()) === null, 'the settings Store is not written before a change')
let panel = await openSettings(page)
const rowOf = (role) => panel.locator('.settings-rest').filter({ hasText: role })
const lengthOf = async (role) => (await rowOf(role).locator('.settings-length').textContent()) ?? ''
assert((await lengthOf('Principal')) === '3:00' && (await rowOf('Principal').textContent())?.includes('6–8 reps'), 'Definições lists Principal at 3:00 with its rep range')
assert((await lengthOf('Abs')) === '1:00', 'and Abs at 1:00')
await panel.getByRole('button', { name: 'Mais 15 segundos de Principal' }).click()
assert((await lengthOf('Principal')) === '3:15', '+ moves Principal to 3:15')
assert((await rowOf('Principal').getByText('Alterado').count()) === 1, 'the changed row is marked Alterado')
const minusAbs = panel.getByRole('button', { name: 'Menos 15 segundos de Abs' })
for (let i = 0; i < 3; i++) await minusAbs.click()
assert((await lengthOf('Abs')) === '0:15' && (await minusAbs.isDisabled()), 'a rest stops at 0:15, with − disabled there')
await page.screenshot({ path: `${SHOTS}/rest-timer-settings.png` })
await panel.getByRole('button', { name: 'Repor o descanso de Abs' }).click()
assert((await lengthOf('Abs')) === '1:00', 'Repor puts Abs back to 1:00')
await panel.getByRole('button', { name: 'Fechar' }).click()
await page.clock.runFor(20)
const stored = JSON.parse((await settingsStore()) ?? 'null')
assert(stored?.version === SETTINGS_SCHEMA_VERSION && stored.rest.main === 195 && stored.rest.abs === 60 && stored.sound === true, 'the change is written to the settings Store')

await tick(1)
await shows('3:15', 'the next rest takes the new Principal length, without a reload')
await bar.getByRole('button', { name: 'Saltar' }).click()
panel = await openSettings(page)
await panel.getByRole('button', { name: 'Repor o descanso de Principal' }).click()
assert((await lengthOf('Principal')) === '3:00' && (await rowOf('Principal').getByText('Alterado').count()) === 0, 'Repor puts Principal back to 3:00 and drops Alterado')
await panel.getByRole('button', { name: 'Fechar' }).click()
await tick(1)
await tick(1)
await shows('3:00', 'and the next rest is 3:00 again')
await bar.getByRole('button', { name: 'Saltar' }).click()

panel = await openSettings(page)
const som = panel.getByRole('switch', { name: 'Som' })
assert(await som.isChecked(), 'Som is on by default')
await som.click()
assert(!(await som.isChecked()), 'the switch turns Som off')
await panel.getByRole('button', { name: 'Fechar' }).click()
await page.clock.runFor(20)
assert(JSON.parse((await settingsStore()) ?? 'null')?.sound === false, 'Som off is written to the settings Store')
const before = (await device()).tones
await tick(1)
await tick(1)
await page.clock.runFor(180_000)
await shows('Vai!', 'with Som off the rest still ends')
assert((await device()).tones === before, 'with Som off the end of the rest is silent')
await page.clock.runFor(4_000)
panel = await openSettings(page)
await panel.getByRole('switch', { name: 'Som' }).click()
await panel.getByRole('button', { name: 'Fechar' }).click()

await tick(1)
await tick(1)
await page.clock.runFor(30_000)
await shows('2:30', 'a new rest has counted 30 s')
const kept = await restValue()
assert(kept?.version === REST_RECORD_VERSION && kept.rest?.setIndex === 0 && kept.rest.endsAt - kept.rest.startedAt === 180_000, 'the running rest is kept in its device value')
await reloadApp(page)
await shows('2:30', 'a reload mid-rest shows the bar with the time left')
assert((await page.locator('.focus-set-label').textContent())?.startsWith('A seguir · Série '), 'the card above the restored dock shows the set that comes next')
assert((await device()).held === 1, 'the restored rest holds a wake lock')
assert((await device()).contexts === 0, 'no tap has readied the audio since the reload')
await bar.locator('.rest-dock-label').click()
signals = await device()
assert(signals.contexts === 1 && signals.resumes === 1 && signals.session === 'playback', 'the first tap after the reload readies the audio')
await page.clock.runFor(150_000)
await shows('Vai!', 'the restored rest ends on time')
assert((await device()).tones === 3, 'and beeps, since the page was there at its end')
await page.clock.runFor(4_000)
await shows(null, 'the restored rest hides itself after the end')
assert((await restValue())?.rest === null, 'the end of its window clears the device value')

const reloadAt = async (ms) => {
  await page.goto('about:blank')
  await page.clock.runFor(ms)
  await page.goto(URL + '#treino')
  await rendered(page)
}
await tick(1)
await tick(1)
await reloadAt(182_000)
await shows('Vai!', 'a rest that ended while the page was gone opens ended')
assert((await device()).tones === 0, 'with no late beep')
await page.screenshot({ path: `${SHOTS}/rest-timer-restored-ended.png` })
await page.clock.runFor(2_000)
await shows(null, 'and hides at the end of its window')

await tick(1)
await tick(1)
await reloadAt(190_000)
await shows(null, 'a rest whose ended window passed while the page was gone does not open')
assert((await restValue())?.rest === null, 'and its device value is cleared')

await tick(1)
await tick(1)
await shows('3:00', 'a rest starts')
await bar.getByRole('button', { name: 'Saltar' }).click()
await page.clock.runFor(20)
assert((await restValue())?.rest === null, 'Saltar clears the device value')
await tick(1)
await tick(1)
await tick(1)
await page.clock.runFor(20)
assert((await restValue())?.rest === null, 'un-ticking the set that started the rest clears the device value')
await reloadApp(page)
await shows(null, 'so a reload opens no rest')

await tick(1)
await shows('3:00', 'a rest starts')
confirmNext(page, new RegExp(BENCH), { accept: true })
await removeSessionExercise(session, BENCH)
await shows(null, 'removing the Exercise the rest times from the session takes the bar away')
assert((await restValue())?.rest === null, 'and clears the device value')

await leaveFocus(page)
await page.getByRole('button', { name: 'Dia anterior' }).click()
await startUpper()
await tick(1)
await shows(null, 'ticking a set in a session of an earlier date starts no rest')

noErrors()
await browser.close()
