// The one way scripts drive shared flows. e2e/*.mjs and the verify-treino session import it,
// so a UI change is fixed here once instead of in every script's copy.

import { readFileSync } from 'node:fs'
import { addDays, mondayOf, toIsoDate } from '../src/domain/dates.ts'
import { DEVICE_KEY, STORE_KEY } from '../src/domain/storeKeys.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../src/domain/workoutStorage.ts'

export { toIsoDate }

const STORE_NAMES = Object.keys(STORE_KEY)

export function appUrl() {
  const url = process.env.APP_URL
  if (!url) throw new Error('set APP_URL to a test server: run the script with npm run e2e -- <name>')
  return url
}

export const assert = (ok, msg) => { if (!ok) throw new Error('FAIL: ' + msg); console.log('ok:', msg) }

export const SHOTS = process.env.SHOTS ?? 'e2e/shots'
export const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
export const DESKTOP = { viewport: { width: 1280, height: 900 } }

export const FAILED_LOAD = /^Failed to load resource/

export async function openPage(browser, { mobile = false, expectErrors = [], ...options } = {}) {
  const page = await browser.newPage({ ...(mobile ? PHONE : DESKTOP), ...options })
  const errors = []
  const expected = []
  const matches = (text, re) => text.search(re) !== -1
  const record = (text) => (expectErrors.some((re) => matches(text, re)) ? expected : errors).push(text)
  page.on('pageerror', (e) => record(e.message))
  page.on('console', (m) => m.type() === 'error' && record(m.text()))
  const noErrors = (check = assert) => {
    check(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.join(' / ') : ''))
    const missing = expectErrors.filter((re) => !expected.some((text) => matches(text, re)))
    if (expectErrors.length) check(missing.length === 0, 'every expected console error appeared' + (missing.length ? ', missing: ' + missing.join(' ') : ''))
  }
  return { page, errors, expected, noErrors }
}

/** A flow failed for a reason the caller can act on; `fix` says how. Playwright's own timeouts say neither. */
export class FlowError extends Error {
  constructor(message, fix) {
    super(message)
    this.fix = fix
  }
}

/** The localStorage documents, parsed (null when absent), by STORE_KEY name: `workoutPlans`, `workoutSessions`, `exercises`, `equipment`. */
export const readStored = (page) =>
  page.evaluate((keys) => Object.fromEntries(keys.map(([name, key]) => [name, JSON.parse(localStorage.getItem(key) ?? 'null')])), Object.entries(STORE_KEY))

const storesUrl = (url, name) => new URL(name ? `api/stores/${encodeURIComponent(STORE_KEY[name])}` : 'api/stores', url).href

const serverEntry = async (page, url, name) => (await (await page.request.get(storesUrl(url))).json())[STORE_KEY[name]]

export async function readServerStore(page, url, name) {
  const entry = await serverEntry(page, url, name)
  return entry ? JSON.parse(entry.doc) : null
}

/** Empties the server's database. Only a server scripts/testServer.mjs started (npm run e2e, verify-treino launch.sh, perf.mjs), in vite or serve mode, has the reset. */
export async function resetServer(page, url) {
  const res = await page.request.delete(storesUrl(url))
  if (!res.ok()) throw new FlowError(`${url} refused to reset its stores (${res.status()})`, 'drive a test server: npm run e2e, or verify-treino launch.sh, both start a server through scripts/testServer.mjs with a temp WORKOUT_DB')
}

/** The app renders only after it has fetched the server's stores, which is after the page's `load` event. */
export const rendered = (page) => page.locator('#root > *').first().waitFor()

/** Opens the app on an empty server, as a first visit: the page's context must be new, so its localStorage is empty. */
export async function loadApp(page, url) {
  if (page.url() !== 'about:blank') await page.goto('about:blank')
  await page.goto(url)
  await rendered(page)
}

export async function openFresh(page, url) {
  await resetServer(page, url)
  await loadApp(page, url)
}

/** page.reload(), then waits until the app has rendered again. */
export async function reloadApp(page) {
  await page.reload()
  await rendered(page)
}

export async function clickAndReload(page, button) {
  await Promise.all([page.waitForEvent('load'), button.click()])
  await rendered(page)
}

/** Resolves once every change this page made has reached the server. */
export const synced = (page) =>
  page.waitForFunction((key) => (JSON.parse(localStorage.getItem(key) ?? 'null')?.pending ?? []).length === 0, DEVICE_KEY.sync)

/** Writes one store on the server as another device would; the page sees it on its next load. */
export async function putStore(page, url, name, doc) {
  await synced(page)
  const current = await serverEntry(page, url, name)
  const res = await page.request.put(storesUrl(url, name), { data: { doc: JSON.stringify(doc), baseRev: current?.rev ?? null } })
  if (!res.ok()) throw new FlowError(`the server refused ${name} (${res.status()})`, 'check the server log')
}

export const putSessions = (page, url, sessions) => putStore(page, url, 'workoutSessions', { version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions })

/** Puts `state` (the readStored shape) on an emptied server, so the next page load boots from it. Call before page.goto. */
export async function seedStored(page, url, state) {
  await resetServer(page, url)
  for (const name of STORE_NAMES) {
    if (state[name] == null) continue
    const res = await page.request.put(storesUrl(url, name), { data: { doc: JSON.stringify(state[name]), baseRev: null } })
    if (!res.ok()) throw new FlowError(`the server refused ${name} (${res.status()})`, 'check the server log')
  }
}

/** The local calendar date as YYYY-MM-DD, which is the date the app calls today. */
export const todayIso = () => toIsoDate(new Date())

export const daysAgo = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d }

export const mondayWeeksAgo = (n) => addDays(mondayOf(todayIso()), -7 * n)

/** The app's long date, "quarta-feira, 7 de outubro": `longDate.format(date)`. */
export const longDate = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })

export const noHorizontalScroll = (page, inside = []) =>
  page.evaluate((selectors) => document.documentElement.scrollWidth <= innerWidth && selectors.every((selector) => [...document.querySelectorAll(selector)].every((el) => el.scrollWidth <= el.clientWidth)), inside)

export const exactly = (text) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')

/** In the open exercise picker, picks `name`: a catalog Exercise or one of the user's own by name, else a new one. */
export async function pickExercise(page, name) {
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Pesquisar exercício').fill(name)
  const found = dialog.locator('.result:not([disabled])').filter({ has: page.locator('.result-name', { hasText: exactly(name) }) })
  if ((await found.count()) > 0) await found.first().click()
  else {
    const create = dialog.getByRole('button', { name: `+ Criar “${name}”` })
    if ((await create.count()) === 0) {
      const names = await dialog.locator('.result:not([disabled]) .result-name').allTextContents()
      throw new FlowError(`cannot pick "${name}": it is already in the day or session`, `pickable: ${names.slice(0, 10).join(', ')}`)
    }
    await create.click()
  }
  await dialog.waitFor({ state: 'detached' })
}

export async function openPicker(scope, query) {
  const dialog = scope.page().getByRole('dialog')
  await scope.getByRole('button', { name: 'Exercício', exact: true }).click()
  await dialog.waitFor()
  if (query !== undefined) await dialog.getByLabel('Pesquisar exercício').fill(query)
}

export async function closePicker(page) {
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Fechar', exact: true }).click()
  await dialog.waitFor({ state: 'detached' })
}

/** Adds an Exercise to a Workout Day's card or a session's card through its "+ Exercício" picker. */
export async function addExercise(scope, name) {
  await openPicker(scope)
  await pickExercise(scope.page(), name)
}

/** Swaps a Planned Exercise for another through its swap picker, keeping its role, sets and reps. */
export async function swapExercise(scope, from, to) {
  await scope.getByRole('button', { name: `Trocar ${from}`, exact: true }).click()
  await pickExercise(scope.page(), to)
}

/** On Treino → Plano de treino, creates a Workout Plan of 3 (Push · Pull · Full body) or 4 (Upper and Lower twice) days. */
export async function createWorkoutPlan(page, { name, days = 3 } = {}) {
  if ((await page.getByRole('heading', { name: 'Novo plano de treino' }).count()) === 0) await page.getByRole('button', { name: '+ Novo plano' }).click()
  if (name) await page.getByRole('textbox', { name: 'Nome', exact: true }).fill(name)
  await page.getByRole('button', { name: new RegExp(`^${days} dias`) }).click()
  await page.getByRole('button', { name: 'Criar plano' }).click()
  await page.getByRole('region', { name: 'Blocos' }).waitFor()
}

/** Opens a Treino tab ('Registo', 'Plano de treino', 'Material') through the tab bar. */
export async function openWorkoutTab(page, name) {
  const tab = page.getByRole('navigation', { name: 'Treino' }).getByRole('button', { name, exact: true })
  await tab.click()
  await tab.and(page.locator('[aria-current="page"]')).waitFor()
}

export const planTabs = (page) => page.getByRole('navigation', { name: 'Planos de treino' }).getByRole('button').allTextContents()

/** On Treino → Material, adds a Gym (it becomes the active one) and ticks each material label in `has`. */
export async function addGym(page, name, has = []) {
  await page.getByRole('textbox', { name: 'Nome do novo local' }).fill(name)
  await page.getByRole('button', { name: 'Adicionar local' }).click()
  const checks = page.getByRole('list', { name: `Material em ${name}` })
  await checks.waitFor()
  for (const label of has) {
    const box = checks.getByRole('checkbox', { name: label, exact: true })
    if ((await box.count()) === 0) throw new FlowError(`no material "${label}"`, `material: ${(await checks.locator('label').allTextContents()).join(', ')}`)
    await box.check()
  }
}

export const offlineLine = (page) => page.getByRole('status').filter({ hasText: 'Sem ligação ao servidor. As alterações ficam neste navegador até voltar.' })

export const serverGyms = async (page, url) => ((await readServerStore(page, url, 'equipment'))?.gyms ?? []).map((g) => g.name).join('|')

const STORE_REQUESTS = '**/api/stores**'

export async function failStoreRequests(page, { method, store, status } = {}) {
  let failed = 0
  const matches = (request) => (!method || request.method() === method) && (!store || request.url().endsWith(`/api/stores/${encodeURIComponent(STORE_KEY[store])}`))
  const handler = (route) => {
    if (!matches(route.request())) return route.continue()
    failed++
    return status ? route.fulfill({ status, contentType: 'application/json', body: '{"error":"refused"}' }) : route.abort()
  }
  await page.route(STORE_REQUESTS, handler)
  return { failed: () => failed, restore: () => page.unroute(STORE_REQUESTS, handler) }
}

export async function addGymWhileServerUnreachable(page, name) {
  await failStoreRequests(page)
  await addGym(page, name)
  await offlineLine(page).waitFor()
}

export async function serverReachableAgain(page) {
  await page.unroute(STORE_REQUESTS)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
}

/** Shows one day of the selected Training Block in Plano de treino and returns its card. */
export async function workoutDay(page, name) {
  await page.getByRole('navigation', { name: /^Dias de / }).getByRole('button', { name, exact: true }).click()
  return page.getByRole('region', { name, exact: true })
}

/** A stand-in for the Whisper worker, so a script dictates a known text without the 250 MB model. */
const FAKE_WHISPER = `self.onmessage = async ({ data }) => {
  if (data.type === 'warmUp') self.postMessage({ type: 'ready' })
  if (data.type === 'transcribe') self.postMessage({ type: 'result', id: data.id, text: await (await fetch('/__fake-whisper')).text() })
}`

export const FAKE_MIC_ARGS = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']

/** Replaces the Whisper worker in `context` with one that transcribes any recording as the text last passed to `say`. Launch the browser with FAKE_MIC_ARGS. */
export async function fakeWhisper(context) {
  let text = ''
  await context.route('**/whisper.worker.ts*', (route) => route.fulfill({ contentType: 'text/javascript', body: FAKE_WHISPER }))
  await context.route('**/__fake-whisper', (route) => route.fulfill({ contentType: 'text/plain; charset=utf-8', body: text }))
  return { say: (said) => { text = said } }
}

export const recordPastTheClipsSpeech = (page) => page.waitForTimeout(11_000)

export async function failWhisperDownload(context) {
  const body = `self.onmessage = ({ data }) => { if (data.type === 'warmUp') self.postMessage({ type: 'error', message: 'e2e: model download failed' }) }`
  await context.route('**/whisper.worker.ts*', (route) => route.fulfill({ contentType: 'text/javascript', body }))
}

export const onNextLoad = (page, script, arg) => {
  const once = `e2e-once-${Math.random()}`
  return page.addInitScript({ content: `if (!sessionStorage.getItem(${JSON.stringify(once)})) { sessionStorage.setItem(${JSON.stringify(once)}, '1'); (${script})(${JSON.stringify(arg)}) }` })
}

function refuse({ keys = [], prefixes = [], times = Infinity, thenKeys = [] }) {
  const setItem = (window.e2eSetItem ??= Storage.prototype.setItem)
  let left = times
  Storage.prototype.setItem = function (key, value) {
    if (left > 0 && (keys.includes(key) || prefixes.some((prefix) => key.startsWith(prefix)))) {
      left--
      throw new DOMException('full', 'QuotaExceededError')
    }
    if (left === 0 && thenKeys.includes(key)) throw new DOMException('full', 'QuotaExceededError')
    return setItem.call(this, key, value)
  }
}

export const refuseWrites = (page, keys) => page.evaluate(refuse, keys)

export const refuseWritesOnNextLoad = (page, keys) => onNextLoad(page, refuse, keys)

export const writeOnNextLoad = (page, key, text) => onNextLoad(page, ([key, text]) => localStorage.setItem(key, text), [key, text])

export const V1_PLANS = JSON.stringify({ version: 1, plans: [{ id: 'wp1', name: 'Plano antigo', days: ['wd1', 'wd2', 'wd3'].map((id) => ({ id, name: id, exercises: [{ exerciseId: 'x1', sets: 3, reps: { min: 8, max: 12 } }] })) }], activePlanId: 'wp1' })

export const seedV1Plans = (page) => page.addInitScript(([key, doc]) => localStorage.getItem(key) ?? localStorage.setItem(key, doc), [STORE_KEY.workoutPlans, V1_PLANS])

export async function exportBackupFile(page, scope = page) {
  const [download] = await Promise.all([page.waitForEvent('download'), scope.getByRole('button', { name: 'Exportar dados' }).click()])
  return { file: JSON.parse(readFileSync(await download.path(), 'utf8')), download }
}

export const failExport = (page) =>
  page.evaluate(() => {
    URL.createObjectURL = () => {
      throw new Error('export test')
    }
  })

export const allowWrites = (page) =>
  page.evaluate(() => {
    if (window.e2eSetItem) Storage.prototype.setItem = window.e2eSetItem
  })

export const storageFullLine = (page) => page.getByRole('alert').filter({ hasText: 'Não foi possível guardar neste navegador: o armazenamento está cheio. Exporta os dados.' })

export const conflictLine = (page) => page.getByRole('alert').filter({ hasText: 'Os dados mudaram noutro dispositivo.' })

export const blockStorage = (page) =>
  page.addInitScript(() => Object.defineProperty(window, 'localStorage', { configurable: true, get: () => { throw new DOMException('The operation is insecure.', 'SecurityError') } }))

export const failReadOnNextLoad = (page, key) =>
  onNextLoad(page, ([key, syncKey]) => {
    const { getItem, setItem } = Storage.prototype
    let armed = false
    let done = false
    Storage.prototype.setItem = function (k, v) {
      if (k === syncKey && !done) armed = true
      return setItem.call(this, k, v)
    }
    Storage.prototype.getItem = function (k) {
      if (armed && k === key) {
        armed = false
        done = true
        throw new DOMException('The operation is insecure.', 'SecurityError')
      }
      return getItem.call(this, k)
    }
  }, [key, DEVICE_KEY.sync])

export const failFirstReadOnNextLoad = (page, key) =>
  onNextLoad(page, (key) => {
    const { getItem } = Storage.prototype
    Storage.prototype.getItem = function (k) {
      if (k !== key) return getItem.call(this, k)
      Storage.prototype.getItem = getItem
      throw new DOMException('The operation is insecure.', 'SecurityError')
    }
  }, key)

export const failReadAfterNextWrite = (page, key) =>
  page.evaluate((key) => {
    const { getItem, setItem } = Storage.prototype
    let armed = false
    Storage.prototype.setItem = function (k, v) {
      if (k === key) armed = true
      return setItem.call(this, k, v)
    }
    Storage.prototype.getItem = function (k) {
      if (!armed || k !== key) return getItem.call(this, k)
      Storage.prototype.getItem = getItem
      Storage.prototype.setItem = setItem
      throw new DOMException('e2e: read failed after write', 'InvalidStateError')
    }
  }, key)

export const SYNC_FAILED_ERROR = /e2e: read failed after write/

export const failedLine = (page) => page.getByRole('alert').filter({ hasText: 'Um erro do Treino parou o envio das alterações para o servidor.' })

export const readOnlyLine = (page) => page.getByRole('status').filter({ hasText: 'Só leitura: este navegador não deixa o Treino guardar dados. Vês o que está no servidor, mas não podes alterar nada.' })

export const unreadLine = (page) => page.getByRole('alert').filter({ hasText: 'Não foi possível ler os dados deste navegador:' })
