import { chromium } from 'playwright'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { appUrl, assert, closePlanned, exactly, loadApp, mondayWeeksAgo, openPage, openPlanned, openWorkoutTab, planTabs, readServerStore, readStored, seedRefused, seedStored, STORED_RULES, synced, workoutDay, EXERCISES_SCHEMA_VERSION, WORKOUT_PLANS_SCHEMA_VERSION, WORKOUT_SESSIONS_SCHEMA_VERSION, FIXED_TODAY } from './_driver.mjs'
const URL = await appUrl()
const browser = await chromium.launch()
const { page: fresh, noErrors: freshNoErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: FIXED_TODAY })
const V4_PLANS = 4
const v4Plans = {
  version: V4_PLANS,
  plans: [{ id: 'tres', name: 'Antigo', split: 'ppf', blocks: [{ id: 'b3', name: 'Bloco A', weeks: 6, light: false, days: ['p', 'q', 'r'].map((id) => ({ id, name: id, exercises: [{ exerciseId: 'x1', role: 'main', sets: 3, reps: { min: 8, max: 12 }, weeks: null, since: null }] })) }], start: null }],
  activePlanId: 'tres',
}
await seedStored(fresh, URL, {
  exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'x1', name: 'Agachamento' }] },
  workoutSessions: { version: 2, sessions: [{ id: 'old', date: mondayWeeksAgo(1), workoutDayId: 'p', exercises: [{ exerciseId: 'x1', sets: [{ reps: 5, kg: 100 }, { reps: null, kg: 100 }] }] }] },
})
await seedRefused(URL, 'workoutPlans', v4Plans, STORED_RULES.unknownVersion)
await loadApp(fresh, URL + '#treino')
await openWorkoutTab(fresh, 'Plano de treino')
assert(await fresh.getByRole('button', { name: 'Criar plano' }).count() === 1 && (await planTabs(fresh)).length === 0, 'a version 4 plan, from before one run per Exercise per block, is not read: the app starts with no plan')
const keys = await fresh.evaluate(() => Object.keys(localStorage))
const aside = keys.filter((k) => k.startsWith(`${STORE_ADDRESS.workoutPlans}:unreadable:`))
assert(aside.length === 1 && (await fresh.evaluate((key) => localStorage.getItem(key), aside[0])) === JSON.stringify(v4Plans), 'its text is kept aside')
const migrated = await readStored(fresh)
assert(migrated.workoutPlans.version === V4_PLANS && migrated.workoutSessions.version === WORKOUT_SESSIONS_SCHEMA_VERSION, 'the plans stay as they were until changed, and the sessions are saved at the current version')
assert(JSON.stringify(migrated.workoutSessions.sessions[0].exercises[0].sets.map((s) => s.done)) === '[true,false]', 'a set with reps reads as done, one without as pending')
await loadApp(fresh, `${URL}#treino/${mondayWeeksAgo(1)}`)
await openWorkoutTab(fresh, 'Registo')
const dropped = fresh.locator('.session-title', { hasText: 'Dia de treino eliminado' })
await dropped.waitFor()
assert((await dropped.count()) === 1, 'a session from a dropped plan reads Dia de treino eliminado')

await fresh.close()
const { page: v7Page, noErrors: v7NoErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: FIXED_TODAY })
const V7_PLANS = 7
const v7Row = { exerciseId: 'x1', role: 'main', sets: 3, reps: { min: 6, max: 8 } }
const v7Block = (id, name, light) => ({ id, name, weeks: light ? 1 : 8, light, days: [1, 2, 3].map((n) => ({ id: `${id}-d${n}`, name: ['Upper', 'Lower', 'Full body'][n - 1], exercises: n === 1 ? [v7Row] : [] })), runs: [{ exerciseId: 'x1', weeks: null, since: '2026-10-05' }] })
const v7Plans = { version: V7_PLANS, plans: [{ id: 'p7', name: 'Antes', split: 'ulf', blocks: [v7Block('n7', 'Normal', false), v7Block('l7', 'Leve', true)], start: null }], activePlanId: 'p7' }
await seedStored(v7Page, URL, { exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: [{ id: 'x1', name: 'Agachamento' }] }, workoutPlans: v7Plans })
await loadApp(v7Page, URL + '#treino')
await openWorkoutTab(v7Page, 'Plano de treino')
const v7Card = (name) => v7Page.getByRole('region', { name: 'Blocos' }).locator('.block-card', { has: v7Page.locator('.block-card-name', { hasText: exactly(name) }) })
assert(await v7Page.getByLabel('Semanas leves de Normal').inputValue() === 'off', 'a version 7 block that was not light opens with no light weeks')
await v7Card('Leve').click()
assert(await v7Page.getByLabel('Semanas leves de Leve').inputValue() === 'all', 'and one saved light opens light every week')
await synced(v7Page)
const v7Stored = (await readStored(v7Page)).workoutPlans
assert(v7Stored.version === WORKOUT_PLANS_SCHEMA_VERSION && JSON.stringify(v7Stored.plans[0].blocks.map((b) => [b.lightEvery, 'light' in b])) === '[[null,false],[1,false]]', `the plans are saved at the current version with the new setting (got ${JSON.stringify(v7Stored)})`)
const v7Aside = await v7Page.evaluate((prefix) => Object.keys(localStorage).filter((k) => k.startsWith(prefix)).map((k) => localStorage.getItem(k)), `${STORE_ADDRESS.workoutPlans}:migrated:`)
assert(v7Aside.length === 1 && JSON.parse(v7Aside[0]).version === V7_PLANS && JSON.stringify(JSON.parse(v7Aside[0]).plans) === JSON.stringify(v7Plans.plans), `the version 7 text is kept aside under :migrated: (got ${JSON.stringify(v7Aside)})`)

await v7Page.close()
const { page: v8Page, noErrors: v8NoErrors } = await openPage(browser, { mobile: false, expectErrors: [], today: FIXED_TODAY })
const V8_PLANS = 8
const v8Ids = ['x1', 'x2', 'x3']
const v8Names = ['Leg Curls', 'Leg Extensions', 'Agachamento']
const v8Runs = [8, 5, null].map((weeks, i) => ({ exerciseId: v8Ids[i], weeks, since: '2026-10-05' }))
const v8Block = { id: 'b8', name: 'Bloco A', weeks: 12, lightEvery: 6, days: [1, 2, 3].map((n) => ({ id: `b8-d${n}`, name: ['Upper', 'Lower', 'Full body'][n - 1], exercises: n === 1 ? v8Ids.map((exerciseId) => ({ ...v7Row, exerciseId, role: 'isolation' })) : [] })), runs: v8Runs }
const v8Plans = { version: V8_PLANS, plans: [{ id: 'p8', name: 'Antes', split: 'ulf', blocks: [v8Block], start: null }], activePlanId: 'p8' }
await seedStored(v8Page, URL, { exercises: { version: EXERCISES_SCHEMA_VERSION, exercises: v8Ids.map((id, i) => ({ id, name: v8Names[i] })) }, workoutPlans: v8Plans })
await loadApp(v8Page, URL + '#treino')
await openWorkoutTab(v8Page, 'Plano de treino')
const v8Weeks = []
const v8Upper = await workoutDay(v8Page, 'Upper')
for (const name of v8Names) {
  const panel = await openPlanned(v8Upper, name)
  v8Weeks.push(await panel.getByLabel(`Semanas de ${name}`).inputValue())
  await closePlanned(panel)
}
assert(v8Weeks.join('|') === '12|5|', `a version 8 run of 8 weeks opens at 12, and other lengths and no limit stay (got ${v8Weeks.join('|')})`)
await synced(v8Page)
const v8Weeks9 = (plans) => JSON.stringify(plans.plans[0].blocks[0].runs.map((r) => r.weeks))
const v8Stored = (await readStored(v8Page)).workoutPlans
assert(v8Stored.version === WORKOUT_PLANS_SCHEMA_VERSION && v8Weeks9(v8Stored) === '[12,5,null]', `the plans are saved at the current version with the new lengths (got ${JSON.stringify(v8Stored)})`)
const v8Server = await readServerStore(v8Page, URL, 'workoutPlans')
assert(v8Server.version === WORKOUT_PLANS_SCHEMA_VERSION && v8Weeks9(v8Server) === '[12,5,null]', `and so is the server’s copy (got ${JSON.stringify(v8Server)})`)
const v8Aside = await v8Page.evaluate((prefix) => Object.keys(localStorage).filter((k) => k.startsWith(prefix)).map((k) => localStorage.getItem(k)), `${STORE_ADDRESS.workoutPlans}:migrated:`)
assert(v8Aside.length === 1 && v8Aside[0] === JSON.stringify(v8Plans), `the version 8 text is kept aside under :migrated: (got ${JSON.stringify(v8Aside)})`)

freshNoErrors()
v7NoErrors()
v8NoErrors()
await browser.close()
