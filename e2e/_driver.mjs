import { readFileSync } from 'node:fs'
import { CROSS_ORIGIN_ISOLATION } from '../server/static.ts'
import { addDays, mondayOf, toIsoDate } from '../src/domain/dates.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { parseWorkoutSessions, WORKOUT_SESSIONS_SCHEMA_VERSION } from '../src/domain/workoutStorage.ts'

export { toIsoDate }

const STORE_NAMES = Object.keys(STORE_ADDRESS)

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

export const FIXED_TODAY = '2026-03-15'

export async function openPage(browser, { mobile = false, expectErrors = [], today = null, ...options } = {}) {
  const page = await browser.newPage({ ...(mobile ? PHONE : DESKTOP), ...options })
  if (today !== null) await page.clock.setFixedTime(new Date(`${today}T12:00:00`))
  const errors = []
  const expected = []
  const matches = (text, re) => text.search(re) !== -1
  const record = (text) => (expectErrors.some((re) => matches(text, re)) ? expected : errors).push(text)
  page.on('pageerror', (e) => record(e.message))
  page.on('console', (m) => m.type() === 'error' && record(m.text()))
  const dialogs = { next: [], every: null, wrong: [] }
  DIALOGS.set(page, dialogs)
  page.on('dialog', (d) => answerDialog(dialogs, d))
  const noErrors = (check = assert) => {
    check(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.join(' / ') : ''))
    check(dialogs.wrong.length === 0, 'every dialog was expected' + (dialogs.wrong.length ? ': ' + dialogs.wrong.join(' / ') : ''))
    check(dialogs.next.length === 0, 'every expected confirm appeared' + (dialogs.next.length ? ', missing: ' + dialogs.next.map((c) => c.text).join(' / ') : ''))
    const missing = expectErrors.filter((re) => !expected.some((text) => matches(text, re)))
    if (expectErrors.length) check(missing.length === 0, 'every expected console error appeared' + (missing.length ? ', missing: ' + missing.join(' ') : ''))
  }
  return { page, errors, expected, noErrors }
}

const DIALOGS = new WeakMap()

function answerDialog(dialogs, d) {
  const message = d.message()
  const expected = dialogs.next.shift()
  if (expected) {
    const ok = typeof expected.text === 'string' ? message === expected.text : expected.text.test(message)
    if (ok) console.log('ok: confirm', JSON.stringify(message))
    else dialogs.wrong.push(`expected ${expected.text}, got ${JSON.stringify(message)}`)
    return expected.accept ? d.accept() : d.dismiss()
  }
  if (dialogs.every) {
    dialogs.every(message)
    return d.accept()
  }
  dialogs.wrong.push(`unexpected ${d.type()} ${JSON.stringify(message)}`)
  return d.dismiss()
}

export function confirmNext(page, text, { accept = true } = {}) {
  DIALOGS.get(page).next.push({ text, accept })
}

export function acceptEveryConfirm(page, onConfirm) {
  DIALOGS.get(page).every = onConfirm
}

export class FlowError extends Error {
  constructor(message, fix) {
    super(message)
    this.fix = fix
  }
}

export const readStored = (page) =>
  page.evaluate((keys) => Object.fromEntries(keys.map(([name, key]) => [name, JSON.parse(localStorage.getItem(key) ?? 'null')])), Object.entries(STORE_ADDRESS))

const storesUrl = (url, name) => new URL(name ? `api/stores/${encodeURIComponent(STORE_ADDRESS[name])}` : 'api/stores', url).href

const serverEntry = async (page, url, name) => (await (await page.request.get(storesUrl(url))).json())[STORE_ADDRESS[name]]

export async function readServerStore(page, url, name) {
  const entry = await serverEntry(page, url, name)
  return entry ? JSON.parse(entry.doc) : null
}

export async function resetServer(page, url) {
  const res = await page.request.delete(storesUrl(url))
  if (!res.ok()) throw new FlowError(`${url} refused to reset its stores (${res.status()})`, 'drive a test server: npm run e2e, or verify-treino launch.sh, both start a server through scripts/testServer.mjs with a temp WORKOUT_DB')
}

export const rendered = (page) => page.locator('#root > *').first().waitFor()

export async function loadApp(page, url) {
  if (page.url() !== 'about:blank') await page.goto('about:blank')
  await page.goto(url)
  await rendered(page)
}

export async function openFresh(page, url) {
  await resetServer(page, url)
  await loadApp(page, url)
}

export async function reloadApp(page) {
  await page.reload()
  await rendered(page)
}

export async function clickAndReload(page, button) {
  await Promise.all([page.waitForEvent('load'), button.click()])
  await rendered(page)
}

export const synced = (page) =>
  page.waitForFunction((key) => (JSON.parse(localStorage.getItem(key) ?? 'null')?.pending ?? []).length === 0, DEVICE_ADDRESS.sync)

export async function putStore(page, url, name, doc) {
  await synced(page)
  const current = await serverEntry(page, url, name)
  const res = await page.request.put(storesUrl(url, name), { data: { doc: JSON.stringify(doc), baseRev: current?.rev ?? null } })
  if (!res.ok()) throw new FlowError(`the server refused ${name} (${res.status()})`, 'check the server log')
}

export function putSessions(page, url, sessions) {
  const doc = { version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions }
  if (parseWorkoutSessions(doc) === null) throw new FlowError('the app refuses the seeded sessions', 'build them in the shape parseWorkoutSessions reads at the current version')
  return putStore(page, url, 'workoutSessions', doc)
}

export async function seedStored(page, url, state) {
  await resetServer(page, url)
  for (const name of STORE_NAMES) {
    if (state[name] == null) continue
    const res = await page.request.put(storesUrl(url, name), { data: { doc: JSON.stringify(state[name]), baseRev: null } })
    if (!res.ok()) throw new FlowError(`the server refused ${name} (${res.status()})`, 'check the server log')
  }
}

export const todayIso = () => toIsoDate(new Date())

export const daysAgo = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d }

export const mondayWeeksAgo = (n) => addDays(mondayOf(todayIso()), -7 * n)

export const longDate = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })

export const noHorizontalScroll = (page, inside = []) =>
  page.evaluate((selectors) => document.documentElement.scrollWidth <= innerWidth && selectors.every((selector) => [...document.querySelectorAll(selector)].every((el) => el.scrollWidth <= el.clientWidth)), inside)

export const exactly = (text) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')

export async function pickExercise(page, name) {
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Pesquisar exercício').fill(name)
  const found = dialog.locator('.result:not([disabled])').filter({ has: page.locator('.result-name', { hasText: exactly(name) }) })
  if ((await found.count()) > 0) await found.first().click()
  else {
    const create = dialog.getByRole('button', { name: `Criar “${name}”`, exact: true })
    if ((await create.count()) === 0) {
      const names = await dialog.locator('.result:not([disabled]) .result-name').allTextContents()
      throw new FlowError(`cannot pick "${name}": it is already in the day or session`, `pickable: ${names.slice(0, 10).join(', ')}`)
    }
    await create.click()
  }
  await dialog.waitFor({ state: 'detached' })
}

export async function openAddChoice(scope) {
  const add = scope.getByRole('button', { name: 'Adicionar', exact: true })
  if ((await add.count()) > 0 && (await add.getAttribute('aria-expanded')) !== 'true') await add.click()
}

export async function addPlannedCardio(day, minutes) {
  await openAddChoice(day)
  await day.getByRole('button', { name: 'Cardio', exact: true }).click()
  const field = day.getByRole('textbox', { name: 'Minutos de cardio' })
  await field.fill(String(minutes))
  await field.press('Enter')
}

export async function logCardio(session, minutes) {
  const cardio = session.getByRole('group', { name: 'Cardio', exact: true })
  const field = cardio.getByRole('textbox', { name: 'Minutos de cardio' })
  await field.fill(String(minutes))
  await field.press('Enter')
  const tick = cardio.getByRole('button', { name: 'Cardio feito' })
  if ((await tick.getAttribute('aria-pressed')) !== 'true') await tick.click()
}

export async function openPicker(scope, query) {
  const dialog = scope.page().getByRole('dialog')
  await openAddChoice(scope)
  await scope.getByRole('button', { name: 'Exercício', exact: true }).click()
  await dialog.waitFor()
  if (query !== undefined) await dialog.getByLabel('Pesquisar exercício').fill(query)
}

export async function closePicker(page) {
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Fechar', exact: true }).click()
  await dialog.waitFor({ state: 'detached' })
}

export async function addExercise(scope, name) {
  await openPicker(scope)
  await pickExercise(scope.page(), name)
}

export async function swapExercise(scope, from, to) {
  await scope.getByRole('button', { name: `Trocar ${from}`, exact: true }).click()
  await pickExercise(scope.page(), to)
}

export async function createWorkoutPlan(page, { name, days = 3 } = {}) {
  if ((await page.getByRole('heading', { name: 'Novo plano de treino' }).count()) === 0) await page.getByRole('button', { name: 'Novo plano', exact: true }).click()
  if (name) await page.getByRole('textbox', { name: 'Nome', exact: true }).fill(name)
  await page.getByRole('button', { name: new RegExp(`^${days} dias`) }).click()
  await page.getByRole('button', { name: 'Criar plano' }).click()
  await page.getByRole('region', { name: 'Blocos' }).waitFor()
}

export async function openWorkoutTab(page, name) {
  const tab = page.getByRole('navigation', { name: 'Treino' }).getByRole('button', { name, exact: true })
  await tab.click()
  await tab.and(page.locator('[aria-current="page"]')).waitFor()
}

export const planTabs = (page) => page.getByRole('navigation', { name: 'Planos de treino' }).getByRole('button').allTextContents()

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
  const matches = (request) => (!method || request.method() === method) && (!store || request.url().endsWith(`/api/stores/${encodeURIComponent(STORE_ADDRESS[store])}`))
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

export async function workoutDay(page, name) {
  await page.getByRole('navigation', { name: /^Dias de / }).getByRole('button', { name, exact: true }).click()
  return page.getByRole('region', { name, exact: true })
}

const FAKE_WHISPER = `self.onmessage = async ({ data }) => {
  if (data.type === 'warmUp') self.postMessage({ type: 'ready' })
  if (data.type === 'transcribe') self.postMessage({ type: 'result', id: data.id, text: await (await fetch('/__fake-whisper')).text() })
}`

export const FAKE_MIC_ARGS = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']

export async function fakeWhisper(context) {
  let text = ''
  let asked = 0
  await context.route('**/whisper.worker.ts*', (route) => route.fulfill({ headers: CROSS_ORIGIN_ISOLATION, contentType: 'text/javascript', body: FAKE_WHISPER }))
  await context.route('**/__fake-whisper', (route) => {
    asked++
    return route.fulfill({ contentType: 'text/plain; charset=utf-8', body: text })
  })
  return { say: (said) => { text = said }, asked: () => asked }
}

export const tapMic = (field) => field.evaluate((box) => new Promise((stopped) => {
  box.querySelector('button[aria-label="Ditar nota"]').click()
  const tap = setInterval(() => {
    const stop = box.querySelector('button[aria-label="Parar ditado"]')
    if (!stop) return
    clearInterval(tap)
    stop.click()
    stopped()
  }, 1)
}))

const WATCH_MIC = () => {
  const level = { heard: false, lastLoud: 0 }
  window.__mic = level
  const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    const stream = await getUserMedia(constraints)
    const ctx = new AudioContext()
    const analyser = ctx.createAnalyser()
    ctx.createMediaStreamSource(stream).connect(analyser)
    const samples = new Float32Array(analyser.fftSize)
    setInterval(() => {
      analyser.getFloatTimeDomainData(samples)
      if (samples.some((v) => Math.abs(v) > 0.01)) { level.heard = true; level.lastLoud = performance.now() }
    }, 50)
    return stream
  }
}

export const watchMic = (page) => page.addInitScript(WATCH_MIC)

export const recordPastTheClipsSpeech = (page) =>
  page.waitForFunction(() => window.__mic.heard && performance.now() - window.__mic.lastLoud > 1500, null, { polling: 250, timeout: 60_000 })

export async function failWhisperDownload(context) {
  const body = `self.onmessage = ({ data }) => { if (data.type === 'warmUp') self.postMessage({ type: 'error', message: 'e2e: model download failed' }) }`
  await context.route('**/whisper.worker.ts*', (route) => route.fulfill({ headers: CROSS_ORIGIN_ISOLATION, contentType: 'text/javascript', body }))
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

export const V1_SESSIONS = JSON.stringify({ version: 1, sessions: [{ id: 'ws-old', date: toIsoDate(daysAgo(1)), workoutDayId: null, exercises: [{ exerciseId: 'x1', sets: [{ reps: 8, kg: 60 }] }], notes: 'Treino antigo' }] })

export const seedV1Sessions = (page) => page.addInitScript(([key, doc]) => localStorage.getItem(key) ?? localStorage.setItem(key, doc), [STORE_ADDRESS.workoutSessions, V1_SESSIONS])

export const earlierSessions = (page) => page.getByRole('heading', { name: 'Treinos anteriores' })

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

export const storageFullLine = (page) => page.getByRole('alert').filter({ hasText: 'Não foi possível guardar: o armazenamento do navegador não tem espaço. Exporta os dados.' })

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
  }, [key, DEVICE_ADDRESS.sync])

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
