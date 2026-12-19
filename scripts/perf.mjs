import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { addDays } from '../src/domain/dates.ts'
import { createWorkoutPlan, fetchServerStores, mondayWeeksAgo, openPage, openWorkoutTab, putSessions, putStore, readStored, saveStore, synced, todayIso, FIXED_TODAY } from '../e2e/_driver.mjs'
import { cliArgs, positiveInteger } from './cliArgs.ts'
import { START_TIMEOUT_MS, startTestServer } from './testServer.mjs'
import { perfRecord } from './perfRecord.ts'
import { METRICS, writeStatus } from './perfStatus.mjs'

const USAGE = 'node scripts/perf.mjs [--runs 7] [--weeks 52] [--against <worktree dir>] [--no-write] [--no-build] [--label <text>] [--profile]'
const CPU_SLOWDOWN = 4
const RECORDED_WEEKS = 52
const { values: opts } = cliArgs(USAGE, {
  options: {
    runs: { type: 'string', default: '7' },
    weeks: { type: 'string', default: String(RECORDED_WEEKS) },
    against: { type: 'string' },
    'no-write': { type: 'boolean', default: false },
    'no-build': { type: 'boolean', default: false },
    label: { type: 'string', default: '' },
    profile: { type: 'boolean', default: false },
  },
})
const RUNS = positiveInteger(USAGE, '--runs', opts.runs)
const HISTORY_WEEKS = positiveInteger(USAGE, '--weeks', opts.weeks)
const here = process.cwd()
const against = opts.against && resolve(opts.against)

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2 }

async function startServer(dir) {
  if (!opts['no-build']) execFileSync('npx', ['vite', 'build', '--logLevel', 'error', ...(opts.profile ? ['--minify', 'false'] : [])], { cwd: dir, stdio: 'inherit' })
  return { dir, ...(await startTestServer({ cwd: dir, port: null, mode: 'serve', dir: null, detach: false, fakeGh: false, timeoutMs: START_TIMEOUT_MS })) }
}

async function seed(browser, url) {
  const { page } = await openPage(browser, { mobile: false, expectErrors: [], today: FIXED_TODAY })
  await page.goto(url + '#treino')
  await openWorkoutTab(page, 'Plano de treino')
  await createWorkoutPlan(page, { name: 'Upper/Lower', days: 4 })
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Novo bloco', exact: true }).click()
  await synced(page)
  const stored = await readStored(page)
  const plans = structuredClone(stored.workoutPlans)
  const plan = plans.plans[0]
  const start = mondayWeeksAgo(HISTORY_WEEKS)
  plan.start = { ...plan.start, since: start }
  const sessions = []
  let n = 0
  for (let week = 0; week < HISTORY_WEEKS; week++) {
    const block = plan.blocks[Math.floor(week / plan.blocks[0].weeks) % plan.blocks.length]
    for (const [k, offset] of [0, 1, 3, 4].entries()) {
      const date = addDays(start, week * 7 + offset)
      if (date >= todayIso()) continue
      const day = block.days[k]
      const id = `perf-${n++}`
      sessions.push({
        id, date, workoutDayId: day.id,
        exercises: day.exercises.map((p, j) => ({
          exerciseId: p.exerciseId,
          sets: Array.from({ length: p.sets }, (_, s) => ({ done: true, kg: 20 + j * 5 + Math.floor(week / 3) * 2.5, reps: p.reps.min + ((week + s) % 3), rir: 2 })),
          target: { kg: 20 + j * 5 + Math.floor(week / 3) * 2.5, reps: p.reps.min, rir: 2 },
        })),
        feel: 1 + (n % 5),
        ...(n % 3 === 0 && { note: { text: `Treino ${n}: correu bem, um pouco cansado no fim.`, createdAt: `${date}T19:00:00`, updatedAt: `${date}T19:05:00` } }),
      })
    }
  }
  await putStore(page, url, 'workoutPlans', plans)
  await putSessions(page, url, sessions)
  await page.close()
  return { stores: await fetchServerStores(url), sessions: sessions.length, sets: sessions.reduce((a, s) => a + s.exercises.reduce((b, e) => b + e.sets.length, 0), 0) }
}

async function restoreStores(url, seeded) {
  for (const [key, now] of Object.entries(await fetchServerStores(url))) {
    if (!seeded[key]) throw new Error(`the server holds ${key}, which the seed never wrote; this harness cannot delete a store`)
    if (now.doc === seeded[key].doc) continue
    await saveStore(url, key, seeded[key].doc, now.rev)
  }
}

const PAINT_OBSERVER = () => {
  let shown
  window.__perf = { lcp: 0, pending: 0, shown: new Promise((resolve) => (shown = resolve)) }
  const fetchIt = window.fetch.bind(window)
  window.fetch = (...args) => {
    window.__perf.pending++
    return fetchIt(...args).finally(() => { window.__perf.pending-- })
  }
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.lcp = e.startTime }).observe({ type: 'largest-contentful-paint', buffered: true })
  const seen = () => { if (!window.__perf.ready && document.querySelector('.day-empty')) { void document.body.offsetHeight; window.__perf.ready = performance.now(); shown() } }
  new MutationObserver(seen).observe(document, { childList: true, subtree: true })
}

const settled = (page) =>
  page.waitForFunction(async () => {
    await document.fonts.ready
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return window.__perf.pending === 0
  })

const timed = (page, act, ready, arg) =>
  page.evaluate(async ([act, ready, arg]) => {
    const fn = (src) => new Function(`return (${src})`)()
    const [a, r] = [fn(act), fn(ready)]
    const before = r.length ? r(null, arg) : null
    const channel = new MessageChannel()
    const task = () => new Promise((res) => { channel.port1.onmessage = res; channel.port2.postMessage(0) })
    const t0 = performance.now()
    a(arg)
    for (let i = 0; i < 5000; i++) {
      if (r(before, arg)) { void document.body.offsetHeight; return performance.now() - t0 }
      await task()
    }
    throw new Error(`never ready: ${ready}`)
  }, [act.toString(), ready.toString(), arg])

const shown = async (cdp) => {
  let timer
  const late = new Promise((_, reject) => (timer = setTimeout(() => reject(new Error('the day-empty card did not appear within 60 s')), 60000)))
  try { await Promise.race([cdp.send('Runtime.evaluate', { expression: 'window.__perf.shown', awaitPromise: true }), late]) } finally { clearTimeout(timer) }
}

async function measureOnce(browser, url, expected) {
  await restoreStores(url, expected.stores)
  const { page, errors } = await openPage(browser, { mobile: true, expectErrors: [], today: FIXED_TODAY })
  const context = page.context()
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`))
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN })
  await page.addInitScript(PAINT_OBSERVER)
  const load = async () => {
    await shown(cdp)
    await settled(page)
    return page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0]
      const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0
      const res = performance.getEntriesByType('resource')
      const bytes = (re) => res.filter((r) => re.test(r.name)).reduce((a, r) => a + r.transferSize, 0) + (re.test('.html') ? nav.transferSize : 0)
      return { ready: window.__perf.ready, fcp, lcp: window.__perf.lcp, js: bytes(/\.js($|\?)/), css: bytes(/\.css($|\?)/), font: bytes(/\.woff2($|\?)/), api: bytes(/\/api\//) }
    })
  }
  await page.goto(url + '#treino')
  const cold = await load()
  await page.reload()
  const warm = await load()
  const stored = (await readStored(page)).workoutSessions.sessions.length
  if (stored !== expected.sessions) errors.push(`expected ${expected.sessions} sessions in the page, got ${stored}`)

  const startSession = await timed(page, () => document.querySelector('.day-empty .day-start .primary').click(), () => document.querySelectorAll('.focus-card').length > 0)
  const ticks = []
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => document.querySelector('.rest-skip')?.click())
    ticks.push(await timed(page,
      () => [...document.querySelectorAll('.dock-next')].find((b) => !b.disabled).click(),
      (before) => { const n = document.querySelector('.focus-dock').textContent; return before === null ? n : n !== before }))
  }
  const types = []
  for (let i = 0; i < 5; i++) {
    types.push(await timed(page, (kg) => {
      const input = document.querySelector('input[aria-label^="Kg da série"]')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, kg)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }, (_, kg) => { const input = document.querySelector('input[aria-label^="Kg da série"]'); return input[Object.keys(input).find((k) => k.startsWith('__reactProps$'))].value === kg }, `${51 + i},3`))
  }
  await page.getByRole('button', { name: 'Voltar', exact: true }).click()
  const tab = (name) => [...document.querySelectorAll('nav[aria-label="Treino"] button')].find((b) => b.textContent.trim() === name).click()
  const planTab = await timed(page, tab, () => !!document.querySelector('.plan-row'), 'Plano de treino')
  const registoTab = await timed(page, tab, () => document.querySelectorAll('.session-summary').length > 0, 'Registo')
  const today = todayIso()
  const doneSets = (await readStored(page)).workoutSessions.sessions.filter((s) => s.date === today).flatMap((s) => s.exercises.flatMap((e) => e.sets)).filter((s) => s.done).length
  if (doneSets < 6) errors.push(`expected 6 sets ticked today, the store has ${doneSets}`)
  await synced(page)
  await context.close()
  return {
    values: {
      coldLoadMs: cold.ready, warmLoadMs: warm.ready, fcpMs: cold.fcp, lcpMs: cold.lcp,
      startSessionMs: startSession, tickMs: median(ticks), typeKgMs: median(types), planTabMs: planTab, registoTabMs: registoTab,
      jsKB: cold.js / 1024, cssKB: cold.css / 1024, fontKB: cold.font / 1024, apiKB: cold.api / 1024,
    },
    errors,
  }
}

async function profile(page, cdp, label, loadsPage, work) {
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.setSamplingInterval', { interval: 100 })
  await cdp.send('Performance.enable')
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
  const before = loadsPage ? {} : await metrics()
  await cdp.send('Profiler.start')
  await work()
  const { profile: p } = await cdp.send('Profiler.stop')
  const after = await metrics()
  const spent = (name) => (((after[name] ?? 0) - (before[name] ?? 0)) * 1000).toFixed(1)
  console.log(`\n${label}: script ${spent('ScriptDuration')} ms, style ${spent('RecalcStyleDuration')} ms, layout ${spent('LayoutDuration')} ms, task ${spent('TaskDuration')} ms; ${after.Nodes} DOM nodes, ${after.LayoutObjects} layout objects`)
  const self = new Map()
  const dt = p.timeDeltas.reduce((a, b) => a + b, 0) / p.samples.length / 1000
  const byId = new Map(p.nodes.map((n) => [n.id, n]))
  for (const id of p.samples) { const { callFrame: f } = byId.get(id); const k = `${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.lineNumber}`; self.set(k, (self.get(k) ?? 0) + dt) }
  console.log(`\nprofile ${label}: top self time (ms, at ${CPU_SLOWDOWN}× slowdown)`)
  for (const [k, ms] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(`  ${ms.toFixed(1).padStart(7)}  ${k}`)
}

async function profileRun(url) {
  const browser = await chromium.launch()
  const { page } = await openPage(browser, { mobile: true, expectErrors: [], today: FIXED_TODAY })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN })
  await page.addInitScript(PAINT_OBSERVER)
  await profile(page, cdp, 'first visit', true, async () => { await page.goto(url + '#treino'); await shown(cdp); await settled(page) })
  await profile(page, cdp, 'reopen', true, async () => { await page.reload(); await shown(cdp); await settled(page) })
  await profile(page, cdp, 'Começar', false, async () => {
    await page.getByRole('region', { name: 'Sem treino registado' }).getByRole('button', { name: /^Começar / }).click()
    await page.locator('.focus-card').first().waitFor()
  })
  const kg = page.locator('input[aria-label^="Kg da série"]').first()
  await profile(page, cdp, '20 kg entries, typed key by key', false, async () => { for (let i = 0; i < 20; i++) { await kg.fill(String(40 + i)) } })
  const tab = (name) => page.locator('nav[aria-label="Treino"]').getByRole('button', { name, exact: true }).click()
  await page.getByRole('button', { name: 'Voltar', exact: true }).click()
  await profile(page, cdp, 'open Plano de treino', false, async () => { await tab('Plano de treino'); await page.locator('.plan-row').first().waitFor() })
  await profile(page, cdp, 'back to Registo', false, async () => { await tab('Registo'); await page.locator('.session-summary').first().waitFor() })
  await browser.close()
}

async function measureAll(sides) {
  const browser = await chromium.launch()
  try {
    for (const side of sides) { side.work = await seed(browser, side.url); side.runs = []; side.errors = [] }
    const warmup = await measureOnce(browser, sides[0].url, sides[0].work)
    if (warmup.errors.length) throw new Error(`warm-up run failed: ${warmup.errors.join(' / ')}`)
    for (let i = 0; i < RUNS; i++) for (const side of sides) {
      const { values, errors } = await measureOnce(browser, side.url, side.work)
      side.runs.push(values); side.errors.push(...errors)
      process.stdout.write(`.`)
    }
  } finally { await browser.close() }
  console.log()
  return sides.map((side) => ({
    work: { sessions: side.work.sessions, sets: side.work.sets }, errors: side.errors, runs: RUNS,
    metrics: Object.fromEntries(METRICS.map(({ key }) => {
      const xs = side.runs.map((r) => r[key])
      return [key, { median: +median(xs).toFixed(1), min: +Math.min(...xs).toFixed(1), max: +Math.max(...xs).toFixed(1) }]
    })),
  }))
}

const print = (label, r) => {
  console.log(`\n${label}: ${r.work.sessions} sessions, ${r.work.sets} sets; ${r.runs} runs; errors ${r.errors.length}`)
  for (const { key, label: name, unit } of METRICS) { const m = r.metrics[key]; console.log(`  ${name.padEnd(30)} ${String(m.median).padStart(8)} ${unit}  (${m.min}–${m.max})`) }
  if (r.errors.length) console.log('  errors:', [...new Set(r.errors)].join(' / '))
}

const sides = [await startServer(here), ...(against ? [await startServer(against)] : [])]
try {
  if (opts.profile) {
    const browser = await chromium.launch()
    sides[0].work = await seed(browser, sides[0].url)
    await browser.close()
    await profileRun(sides[0].url)
  } else {
    const results = await measureAll(sides)
    const failed = results.some((r) => r.errors.length)
    print(here, results[0])
    if (against) {
      print(against, results[1])
      console.log('\nthis tree vs --against (median):')
      for (const { key, label } of METRICS) {
        const [a, b] = [results[0].metrics[key].median, results[1].metrics[key].median]
        console.log(`  ${label.padEnd(30)} ${b} → ${a}  (${b ? (((a - b) / b) * 100).toFixed(1) : '0'}%)`)
      }
    }
    const record = perfRecord({ comparing: Boolean(against), failed, weeks: HISTORY_WEEKS, recordedWeeks: RECORDED_WEEKS, noWrite: opts['no-write'] })
    if (!record.write && record.reason) console.log(`\nnot writing perf/: ${record.reason}`)
    if (record.write) {
      const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
      const dirty = execFileSync('git', ['status', '--porcelain', '--', 'src', 'index.html', 'server', 'vite.config.ts'], { encoding: 'utf8' }).trim() !== ''
      const entry = { at: new Date().toISOString(), commit: dirty ? `${commit}+dirty` : commit, label: opts.label, cpuSlowdown: CPU_SLOWDOWN, ...results[0] }
      if (!existsSync('perf')) mkdirSync('perf')
      writeFileSync('perf/latest.json', JSON.stringify(entry, null, 2) + '\n')
      const history = existsSync('perf/history.jsonl') ? readFileSync('perf/history.jsonl', 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []
      history.push(entry)
      const kept = history.length > 20 ? [history[0], ...history.slice(-19)] : history
      writeFileSync('perf/history.jsonl', kept.map((e) => JSON.stringify({ ...e, work: undefined })).join('\n') + '\n')
      writeStatus(kept, entry)
      console.log('\nwrote perf/latest.json, perf/history.jsonl and perf/STATUS.md')
    }
    if (failed) process.exitCode = 1
  }
} finally { for (const s of sides) s.stop() }
