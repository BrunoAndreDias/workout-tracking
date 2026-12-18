import { readFileSync } from 'node:fs'
import { addDays, mondayOf, toIsoDate } from '../src/domain/dates.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { readWorkoutSessions, WORKOUT_SESSIONS_SCHEMA_VERSION } from '../src/modules/workout-session/sessionsDocument.ts'
import { isRetiredPlans, parseWorkoutPlans, WORKOUT_PLANS_SCHEMA_VERSION } from '../src/modules/workout-plan/plansDocument.ts'
import { httpStoreServer, STORE_TIMEOUTS, storePath, STORES_PATH } from '../src/modules/store-server/storeServer.ts'
import { assertTestServer } from '../scripts/testServerIdentity.mjs'
import { watchDialogs } from './_dialogs.mjs'
import { e2eEnv } from './_env.mjs'
import { leaveFocus } from './_focus.mjs'

export { toIsoDate, WORKOUT_SESSIONS_SCHEMA_VERSION, WORKOUT_PLANS_SCHEMA_VERSION }
export { EXERCISES_SCHEMA_VERSION } from '../src/domain/workoutStorage.ts'
export { EQUIPMENT_SCHEMA_VERSION } from '../src/modules/equipment/equipmentDocument.ts'
export { SETTINGS_SCHEMA_VERSION } from '../src/modules/settings/settings.ts'
export { REST_RECORD_VERSION } from '../src/modules/rest-timer/restRecord.ts'
export { acceptEveryConfirm, confirmNext } from './_dialogs.mjs'
export { blockStorage, breakNextSend, failReadAfterNextWrite, SYNC_FAILED_ERROR } from './_faults.mjs'
export { leaveFocus, openFinish, openMenuItem, openSessionCard, rateSession } from './_focus.mjs'
export { liftTarget, openLift, removeLastSet, removeSessionExercise } from './_lifts.mjs'
export { FAKE_MIC_ARGS, fakeWhisper, tapMic, dictationSettled, holdRecording, micReleased, micIsReleased, watchMic, trackMicStreams, trackMicStreamsOnLoad, recordPastTheClipsSpeech, failWhisperDownload } from './_mic.mjs'

const STORE_NAMES = Object.keys(STORE_ADDRESS)

const { APP_URL, WORKOUT_DB, SHOTS } = e2eEnv(process.env)
let testServer = null

function testServerEnv() {
  if (!APP_URL || !WORKOUT_DB) throw new Error('set APP_URL and WORKOUT_DB to a test server and its database: run the script with npm run e2e -- <name>')
  return { url: APP_URL, db: WORKOUT_DB }
}

export function appUrl() {
  const { url, db } = testServerEnv()
  testServer ??= assertTestServer(url, db).then(() => url)
  return testServer
}

export const testDb = () => testServerEnv().db

export const assert = (ok, msg) => { if (!ok) throw new Error('FAIL: ' + msg); console.log('ok:', msg) }

export { SHOTS }
export const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
export const DESKTOP = { viewport: { width: 1280, height: 900 } }

export const FAILED_LOAD = /^Failed to load resource/

export const FIXED_TODAY = '2026-03-15'

export async function openPage(browser, { mobile, expectErrors, today, ...options }) {
  const page = await browser.newPage({ ...(mobile ? PHONE : DESKTOP), ...options })
  if (today !== null) await page.clock.setFixedTime(new Date(`${today}T12:00:00`))
  const errors = []
  const expected = []
  const matches = (text, re) => text.search(re) !== -1
  const record = (text) => (expectErrors.some((re) => matches(text, re)) ? expected : errors).push(text)
  page.on('pageerror', (e) => record(e.message))
  page.on('console', (m) => m.type() === 'error' && record(m.text()))
  const dialogsAnswered = watchDialogs(page)
  const reportErrors = (check) => {
    check(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.join(' / ') : ''))
    dialogsAnswered(check)
    const missing = expectErrors.filter((re) => !expected.some((text) => matches(text, re)))
    if (expectErrors.length) check(missing.length === 0, 'every expected console error appeared' + (missing.length ? ', missing: ' + missing.join(' ') : ''))
  }
  return { page, errors, expected, noErrors: () => reportErrors(assert), reportErrors }
}

export class FlowError extends Error {
  constructor(message, fix) {
    super(message)
    this.fix = fix
  }
}

export const afterPaint = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve))))

export const readStored = async (page) => {
  await afterPaint(page)
  return page.evaluate((keys) => Object.fromEntries(keys.map(([name, key]) => [name, JSON.parse(localStorage.getItem(key) ?? 'null')])), Object.entries(STORE_ADDRESS))
}

const storeServer = (url) => httpStoreServer({ fetch, origin: url, ...STORE_TIMEOUTS })

const describeOutcome = (answer) => (answer.kind === 'broken' ? `broken (${answer.status})` : answer.kind)

export async function fetchServerStores(url) {
  const answer = await storeServer(url).list({})
  if (answer.kind !== 'ok') throw new FlowError(`listing the stores of ${url} ended ${describeOutcome(answer)}`, 'check the server log')
  return answer.stores
}

export async function saveStore(url, address, doc, baseRev) {
  const answer = await storeServer(url).save(address, doc, baseRev)
  if (answer.kind !== 'ok') throw new FlowError(`saving ${address} to ${url} ended ${describeOutcome(answer)}`, 'check the server log')
}

const serverEntry = async (url, name) => (await fetchServerStores(url))[STORE_ADDRESS[name]]

export async function readServerStore(_page, url, name) {
  const entry = await serverEntry(url, name)
  return entry ? JSON.parse(entry.doc) : null
}

export async function resetServer(page, url) {
  const res = await page.request.delete(new URL(STORES_PATH, url).href)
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

function checkSeededPlans(name, doc) {
  if (name !== 'workoutPlans' || isRetiredPlans(doc)) return
  const read = parseWorkoutPlans(doc)
  if (read.kind === 'refused') throw new FlowError(`the app refuses the seeded Workout Plans: ${read.rule}`, 'build them in the shape parseWorkoutPlans reads at the current version, or seed a retired version to see them put aside')
}

export async function putStore(page, url, name, doc) {
  checkSeededPlans(name, doc)
  await synced(page)
  const current = await serverEntry(url, name)
  await saveStore(url, STORE_ADDRESS[name], JSON.stringify(doc), current?.rev ?? null)
}

export function putSessions(page, url, sessions) {
  const doc = { version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions }
  const read = readWorkoutSessions(doc)
  if (read.kind === 'refused') throw new FlowError(`the app refuses the seeded sessions: ${read.rule}`, 'build them in the shape readWorkoutSessions reads at the current version')
  return putStore(page, url, 'workoutSessions', doc)
}

export async function seedStored(page, url, state) {
  const seeded = STORE_NAMES.filter((name) => state[name] != null)
  for (const name of seeded) checkSeededPlans(name, state[name])
  await resetServer(page, url)
  for (const name of seeded) await saveStore(url, STORE_ADDRESS[name], JSON.stringify(state[name]), null)
}

export const todayIso = () => toIsoDate(new Date())

export const daysAgo = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d }

export const mondayWeeksAgo = (n) => addDays(mondayOf(todayIso()), -7 * n)

export const longDate = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })

export const noHorizontalScroll = (page, inside) =>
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

export async function createWorkoutPlan(page, { name, days }) {
  if ((await page.getByRole('heading', { name: 'Novo plano de treino' }).count()) === 0) await page.getByRole('button', { name: 'Novo plano', exact: true }).click()
  if (name !== null) await page.getByRole('textbox', { name: 'Nome', exact: true }).fill(name)
  await page.getByRole('button', { name: new RegExp(`^${days} dias`) }).click()
  await page.getByRole('button', { name: 'Criar plano' }).click()
  await page.getByRole('region', { name: 'Blocos' }).waitFor()
}

export async function openWorkoutTab(page, name) {
  await leaveFocus(page)
  const sections = page.getByRole('navigation', { name: 'Secções' })
  const sidebar = page.viewportSize().width >= 900
  const workout = sections.getByRole('button', { name: 'Treino', exact: true })
  if (!sidebar && (await workout.getAttribute('aria-current')) !== 'page') await workout.click()
  const tab = (sidebar ? sections : page.getByRole('navigation', { name: 'Treino' })).getByRole('button', { name, exact: true })
  await tab.click()
  await tab.and(page.locator('[aria-current="page"]')).waitFor()
}

export const planTabs = (page) => page.getByRole('navigation', { name: 'Planos de treino' }).getByRole('button').allTextContents()

export async function addGym(page, name, has) {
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

export const STORE_REQUESTS = `**${STORES_PATH}**`

export const isStoreRequest = (request, name) => request.url().endsWith(storePath(STORE_ADDRESS[name]))

export const storeSent = (page, name) => page.waitForResponse((res) => res.request().method() === 'PUT' && isStoreRequest(res.request(), name))

export async function failStoreRequests(page, { method, store, status }) {
  let failed = 0
  const matches = (request) => (method === null || request.method() === method) && (store === null || isStoreRequest(request, store))
  const handler = (route) => {
    if (!matches(route.request())) return route.continue()
    failed++
    return status !== null ? route.fulfill({ status, contentType: 'application/json', body: '{"error":"refused"}' }) : route.abort()
  }
  await page.route(STORE_REQUESTS, handler)
  return { failed: () => failed, restore: () => page.unroute(STORE_REQUESTS, handler) }
}

export async function addGymWhileServerUnreachable(page, name) {
  await failStoreRequests(page, { method: null, store: null, status: null })
  await addGym(page, name, [])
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

const DAY_SINCE = '(hoje|ontem|há \\d+ dias|ainda não)'
export const dayPick = (page, name) => page.getByRole('group', { name: 'Dia de treino' }).getByRole('button', { name: new RegExp(`^${name} ${DAY_SINCE}$`) })
export const dayPicks = (page) => page.getByRole('group', { name: 'Dia de treino' }).getByRole('button').allTextContents()

export async function startDay(page, name) {
  const start = page.getByRole('button', { name: `Começar ${name}`, exact: true })
  if ((await start.count()) === 0) await dayPick(page, name).click()
  await start.click()
}

export const homeTitleText = (date) => { const text = longDate.format(date); return text.charAt(0).toUpperCase() + text.slice(1) }

export const homeTitle = (page) => page.getByRole('heading', { level: 2, name: /^(Segunda|Terça|Quarta|Quinta|Sexta)-feira|^(Sábado|Domingo), \d{1,2} de / })

export const onNextLoad = (page, script, arg) => {
  const once = `e2e-once-${Math.random()}`
  return page.addInitScript({ content: `if (!sessionStorage.getItem(${JSON.stringify(once)})) { sessionStorage.setItem(${JSON.stringify(once)}, '1'); (${script})(${JSON.stringify(arg)}) }` })
}

function refuse({ keys, prefixes, times, thenKeys }) {
  const setItem = (window.e2eSetItem ??= Storage.prototype.setItem)
  let left = times ?? Infinity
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

export const openHome = (page) => page.getByRole('navigation', { name: 'Secções' }).getByRole('button', { name: 'Início', exact: true }).click()

export async function earlierSessions(page) {
  await openHome(page)
  await homeTitle(page).waitFor()
  const count = await page.getByRole('heading', { name: 'Como está o corpo?', exact: true }).count()
  await openWorkoutTab(page, 'Registo')
  return count
}

export async function openSettings(page) {
  await leaveFocus(page)
  await page.getByRole('button', { name: 'Definições' }).click()
  const panel = page.getByRole('dialog', { name: 'Definições' })
  await panel.waitFor()
  return panel
}

export async function closeSettings(page) {
  const panel = page.getByRole('dialog', { name: 'Definições' })
  await panel.getByRole('button', { name: 'Fechar' }).click()
  await panel.waitFor({ state: 'detached' })
}

export async function setTheme(page, name) {
  const panel = await openSettings(page)
  await panel.getByRole('radio', { name, exact: true }).check()
  await closeSettings(page)
}

export async function exportBackupFile(page, scope) {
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

export const failedLine = (page) => page.getByRole('alert').filter({ hasText: 'Um erro do Treino parou o envio das alterações para o servidor.' })

export const readOnlyLine = (page) => page.getByRole('status').filter({ hasText: 'Só leitura: este navegador não deixa o Treino guardar dados. Vês o que está no servidor, mas não podes alterar nada.' })

export const unreadLine = (page) => page.getByRole('alert').filter({ hasText: 'Não foi possível ler os dados deste navegador:' })
