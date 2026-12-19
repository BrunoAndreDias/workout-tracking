import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'
import { dbPath, openStores } from '../server/storeApi.ts'
import { block, date, done, ids, planned, session } from '../src/domain/workoutFixtures.ts'
import type { PlanOf } from '../src/domain/workouts.ts'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { WORKOUT_PLANS_SCHEMA_VERSION } from '../src/modules/workout-plan/plansDocument.ts'
import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../src/modules/workout-session/sessionsDocument.ts'
import { fakeHome } from '../server/tests/fakeHome.ts'
import { exportCharts } from './analytics-export.ts'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

const EXERCISES = { version: 1, exercises: [{ id: 'ex-bench', name: 'Flat Barbell Bench Press' }] }
const sessionsDoc = (reps: number) => ({
  version: 6,
  sessions: [{ id: 's1', date: '2026-10-06', workoutDayId: null, exercises: [{ exerciseId: 'ex-bench', sets: [{ done: true, kg: 100, reps, rir: 1 }] }] }],
})

function seeded() {
  const dir = mkdtempSync(join(tmpdir(), 'analytics-export-test-'))
  dirs.push(dir)
  const from = join(dir, 'treino.sqlite')
  const stores = openStores(from, () => new Date())
  stores.put(STORE_ADDRESS.exercises, JSON.stringify(EXERCISES), null)
  stores.put(STORE_ADDRESS.workoutSessions, JSON.stringify(sessionsDoc(5)), null)
  stores.close()
  return { from, to: join(dir, 'treino-analytics.sqlite'), test: false, today: date('2026-10-21') }
}

const BENCH = ids.exercise('ex-bench')
const ROW = ids.exercise('ex-row')
const CURL = ids.exercise('ex-curl')
const NAMED_LIKE_MAIN = ids.exercise('principais')
const PLAN: PlanOf<'ulf'> = {
  id: ids.plan('p'),
  name: 'Força',
  split: 'ulf',
  blocks: [
    block('A', 8, [
      { id: ids.day('a1'), name: 'Upper', exercises: [planned(CURL, 'isolation'), planned(BENCH, 'main'), planned(ROW, 'secondary')] },
      { id: ids.day('a2'), name: 'Lower', exercises: [] },
      { id: ids.day('a3'), name: 'Full body', exercises: [] },
    ]),
  ],
  start: { blockId: ids.block('A'), since: date('2026-10-05') },
  earlyLight: [],
}

function withPlan() {
  const request = seeded()
  const stores = openStores(request.from, () => new Date())
  const exercises = [{ id: BENCH, name: 'Supino' }, { id: ROW, name: 'Remada' }, { id: CURL, name: 'Curl' }, { id: NAMED_LIKE_MAIN, name: 'Principais' }]
  stores.put(STORE_ADDRESS.exercises, JSON.stringify({ version: 1, exercises }), 1)
  stores.put(STORE_ADDRESS.workoutPlans, JSON.stringify({ version: WORKOUT_PLANS_SCHEMA_VERSION, plans: [PLAN], activePlanId: PLAN.id }), null)
  const sets = [CURL, BENCH, ROW].map((exerciseId) => ({ exerciseId, sets: [done(8, 50, 2)] }))
  stores.put(STORE_ADDRESS.workoutSessions, JSON.stringify({ version: 6, sessions: [session('s1', '2026-10-06', sets, 'a1')] }), 1)
  stores.close()
  return request
}

const query = (path: string, sql: string, ...params: string[]) => {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    return db.prepare(sql).all(...params)
  } finally {
    db.close()
  }
}

describe('exportCharts', () => {
  it('writes one row per done set, with its training week and estimated 1RM', () => {
    const request = seeded()
    expect(exportCharts(request)).toBe('written')
    expect(query(request.to, 'SELECT exercise, week, kg, reps, rir, e1rm FROM sets')).toEqual([{ exercise: 'Flat Barbell Bench Press', week: '2026-10-05', kg: 100, reps: 5, rir: 1, e1rm: 120 }])
    expect(query(request.to, 'SELECT muscle, muscle_label, sets FROM set_muscles')).toEqual([
      { muscle: 'chest', muscle_label: 'Peito', sets: 1 },
      { muscle: 'delt-front', muscle_label: 'Ombro (frente)', sets: 0.5 },
      { muscle: 'triceps', muscle_label: 'Tríceps', sets: 0.5 },
    ])
  })

  it('writes each set’s resolved RIR: its own, or else its Exercise’s', () => {
    const request = seeded()
    const stores = openStores(request.from, () => new Date())
    const exercises = [{ exerciseId: 'ex-bench', sets: [{ done: true, kg: 100, reps: 5, rir: null }, { done: true, kg: 100, reps: 5, rir: 0 }], rir: 1 }]
    stores.put(STORE_ADDRESS.workoutSessions, JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions: [{ id: 's1', date: '2026-10-06', workoutDayId: null, exercises }] }), 1)
    stores.close()
    expect(exportCharts(request)).toBe('written')
    expect(query(request.to, 'SELECT rir, e1rm FROM sets')).toEqual([{ rir: 1, e1rm: 120 }, { rir: 0, e1rm: 100 * (1 + 5 / 30) }])
  })

  it('writes one pain row per session Exercise with a score, at chart format 4', () => {
    const request = seeded()
    const stores = openStores(request.from, () => new Date())
    const exercises = [{ exerciseId: 'ex-bench', sets: [{ done: true, kg: 100, reps: 5, rir: null }, { done: true, kg: 100, reps: 5, rir: null }], pain: 7 }]
    const stopped = [{ exerciseId: 'ex-bench', sets: [{ done: false, kg: 100, reps: 5, rir: null }], pain: 8 }]
    const sessions = [{ id: 's1', date: '2026-10-06', workoutDayId: null, exercises }, { id: 's2', date: '2026-10-13', workoutDayId: null, exercises: stopped }]
    stores.put(STORE_ADDRESS.workoutSessions, JSON.stringify({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions }), 1)
    stores.close()
    expect(exportCharts(request)).toBe('written')
    expect(query(request.to, 'SELECT session_id, date, week, exercise_id, exercise, pain FROM pains')).toEqual([
      { session_id: 's1', date: '2026-10-06', week: '2026-10-05', exercise_id: 'ex-bench', exercise: 'Flat Barbell Bench Press', pain: 7 },
      { session_id: 's2', date: '2026-10-13', week: '2026-10-12', exercise_id: 'ex-bench', exercise: 'Flat Barbell Bench Press', pain: 8 },
    ])
    const [stamp] = query(request.to, "SELECT value FROM export_meta WHERE key = 'stamp'")
    expect(JSON.parse(String(stamp?.value)).format).toBe(4)
  })

  it('leaves the chart database alone when no store changed, and rebuilds it when one did', () => {
    const request = seeded()
    exportCharts(request)
    const written = statSync(request.to).mtimeMs
    expect(exportCharts(request)).toBe('unchanged')
    expect(statSync(request.to).mtimeMs).toBe(written)

    const stores = openStores(request.from, () => new Date())
    stores.put(STORE_ADDRESS.workoutSessions, JSON.stringify(sessionsDoc(8)), 1)
    stores.close()
    expect(exportCharts(request)).toBe('written')
    expect(query(request.to, 'SELECT reps FROM sets')).toEqual([{ reps: 8 }])
  })

  it('rebuilds a chart database that has no stamp table', () => {
    const request = seeded()
    const old = new DatabaseSync(request.to)
    old.exec('CREATE TABLE sets (reps INTEGER)')
    old.close()
    expect(exportCharts(request)).toBe('written')
    expect(query(request.to, 'SELECT reps FROM sets')).toEqual([{ reps: 5 }])
  })

  it('rebuilds an empty chart database file', () => {
    const request = seeded()
    writeFileSync(request.to, '')
    expect(exportCharts(request)).toBe('written')
    expect(query(request.to, 'SELECT reps FROM sets')).toEqual([{ reps: 5 }])
  })

  it('stops on a chart database it cannot read, instead of rebuilding it without a word', () => {
    const request = seeded()
    writeFileSync(request.to, 'not a database, but not ours to throw away either')
    expect(() => exportCharts(request)).toThrow(/file is not a database/)
    expect(readFileSync(request.to, 'utf8')).toBe('not a database, but not ours to throw away either')
  })

  it('refuses a stores row whose rev the server would refuse, before writing anything', () => {
    const request = seeded()
    const db = new DatabaseSync(request.from)
    db.prepare('UPDATE stores SET rev = 1.5 WHERE key = ?').run(STORE_ADDRESS.exercises)
    db.close()
    expect(() => exportCharts(request)).toThrow('a stores row is not')
    expect(existsSync(request.to)).toBe(false)
  })

  it('charts an empty stored document as an absent store, as Treino does', () => {
    const request = seeded()
    const db = new DatabaseSync(request.from)
    db.prepare("UPDATE stores SET doc = '' WHERE key = ?").run(STORE_ADDRESS.workoutSessions)
    db.close()
    expect(exportCharts(request)).toBe('written')
    expect(query(request.to, 'SELECT session_id FROM sessions')).toEqual([])
  })

  it('refuses sessions that name an Exercise the exercises store lacks, as Treino does', () => {
    const request = seeded()
    const db = new DatabaseSync(request.from)
    db.prepare("UPDATE stores SET doc = '' WHERE key = ?").run(STORE_ADDRESS.exercises)
    db.close()
    expect(() => exportCharts(request)).toThrow('the stored Workout Sessions name an unknown Exercise: ex-bench')
  })

  it('leaves the Treino database unchanged byte for byte', () => {
    const request = seeded()
    const before = readFileSync(request.from)
    exportCharts(request)
    expect(readFileSync(request.from).equals(before)).toBe(true)
  })

  it('refuses to write the chart database over the Treino database', () => {
    const request = seeded()
    expect(() => exportCharts({ ...request, to: request.from })).toThrow('cannot be the Treino database')
  })

  it('refuses the default database under WORKOUT_TEST=1', () => {
    const request = seeded()
    expect(() => exportCharts({ ...request, from: dbPath({ test: false, db: undefined }), test: true })).toThrow('WORKOUT_TEST=1')
  })
  it('refuses to write over a symlink to the real database, and to read one under WORKOUT_TEST=1', () => {
    const request = seeded()
    const home = fakeHome()
    try {
      expect(() => exportCharts({ ...request, to: home.linkedDb })).toThrow('refusing to write over')
      expect(() => exportCharts({ ...request, to: home.linkedDir })).toThrow('refusing to write over')
      expect(() => exportCharts({ ...request, from: home.linkedDb, test: true })).toThrow('WORKOUT_TEST=1')
    } finally {
      home.remove()
    }
  })

  it('never reads the real database in place of an empty Treino database path', () => {
    const request = seeded()
    const home = fakeHome()
    try {
      const real = openStores(home.realDb, () => new Date())
      real.put(STORE_ADDRESS.exercises, JSON.stringify(EXERCISES), null)
      real.close()
      expect(() => exportCharts({ ...request, from: '' })).toThrow()
      expect(existsSync(request.to)).toBe(false)
    } finally {
      home.remove()
    }
  })

  it('refuses a chart database that links to the Treino database', () => {
    const request = seeded()
    const link = join(dirname(request.from), 'link.sqlite')
    symlinkSync(request.from, link)
    expect(() => exportCharts({ ...request, to: link })).toThrow('cannot be the Treino database')
  })

  it('writes the Role order of each set, so the dashboard sorts Roles as the app does', () => {
    const request = withPlan()
    exportCharts(request)
    expect(query(request.to, 'SELECT role, role_order FROM sets ORDER BY role_order')).toEqual([
      { role: 'main', role_order: 1 },
      { role: 'secondary', role_order: 2 },
      { role: 'isolation', role_order: 3 },
    ])
  })

  it('writes no Role order for a set outside the plan', () => {
    const request = seeded()
    exportCharts(request)
    expect(query(request.to, 'SELECT role, role_order FROM sets')).toEqual([{ role: null, role_order: null }])
  })

  it('offers the main lifts and each Exercise by id, so no Exercise name or id stands for the main lifts', () => {
    const request = withPlan()
    exportCharts(request)
    const [main] = query(request.to, 'SELECT pick FROM exercise_picks WHERE exercise_id IS NULL').map((r) => String(r.pick))
    expect(query(request.to, 'SELECT exercise_id FROM exercise_picks WHERE pick = ? AND exercise_id IS NOT NULL', String(main))).toEqual([{ exercise_id: BENCH }])
    const each = query(request.to, 'SELECT pick, label, exercise_id FROM exercise_picks WHERE pick != ? ORDER BY sort, label, exercise_id', String(main))
    expect(each.map((r) => [r.label, r.exercise_id])).toEqual([['Curl', CURL], ['Principais', NAMED_LIKE_MAIN], ['Remada', ROW], ['Supino', BENCH]])
    expect(new Set(each.map((r) => r.pick)).size).toBe(4)
  })

  it('offers the main lifts when no plan names one', () => {
    const request = seeded()
    exportCharts(request)
    expect(query(request.to, 'SELECT label FROM exercise_picks WHERE exercise_id IS NULL')).toEqual([{ label: 'Principais' }])
  })
})
