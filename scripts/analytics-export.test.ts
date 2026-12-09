import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'
import { dbPath, openStores } from '../server/storeApi.ts'
import { date } from '../src/domain/workoutFixtures.ts'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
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
  return { from, to: join(dir, 'treino-analytics.sqlite'), env: {}, today: date('2026-10-21') }
}

const query = (path: string, sql: string) => {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    return db.prepare(sql).all()
  } finally {
    db.close()
  }
}

describe('exportCharts', () => {
  it('writes one row per done set, with its training week and estimated 1RM', () => {
    const request = seeded()
    expect(exportCharts(request)).toBe('written')
    expect(query(request.to, 'SELECT exercise, week, kg, reps, rir, e1rm FROM sets')).toEqual([{ exercise: 'Flat Barbell Bench Press', week: '2026-10-05', kg: 100, reps: 5, rir: 1, e1rm: 120 }])
    expect(query(request.to, 'SELECT muscle, muscle_label FROM set_muscles')).toEqual([{ muscle: 'chest', muscle_label: 'Peito' }])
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
    db.prepare("UPDATE stores SET doc = '' WHERE key = ?").run(STORE_ADDRESS.exercises)
    db.close()
    expect(exportCharts(request)).toBe('written')
    expect(query(request.to, 'SELECT id FROM exercises')).toEqual([])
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
    expect(() => exportCharts({ ...request, from: dbPath({}), env: { WORKOUT_TEST: '1' } })).toThrow('WORKOUT_TEST=1')
  })
  it('refuses to write over a symlink to the real database, and to read one under WORKOUT_TEST=1', () => {
    const request = seeded()
    const home = fakeHome()
    try {
      expect(() => exportCharts({ ...request, to: home.linkedDb })).toThrow('refusing to write over')
      expect(() => exportCharts({ ...request, to: home.linkedDir })).toThrow('refusing to write over')
      expect(() => exportCharts({ ...request, from: home.linkedDb, env: { WORKOUT_TEST: '1' } })).toThrow('WORKOUT_TEST=1')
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
})
