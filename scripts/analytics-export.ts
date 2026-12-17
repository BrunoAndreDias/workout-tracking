import { existsSync, renameSync, rmSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { readDiskStoreRows } from '../server/diskStores.ts'
import { testMode } from '../server/env.ts'
import { dbPath, isRealDatabase, sameFile } from '../server/storeApi.ts'
import { mondayOf, toIsoDate } from '../src/domain/dates.ts'
import { MUSCLE_GROUP_LABEL } from '../src/domain/anatomy.ts'
import { isRecord } from '../src/domain/records.ts'
import { ROLE_LABEL } from '../src/domain/splits.ts'
import { ROLES } from '../src/domain/workouts.ts'
import type { Role } from '../src/domain/workouts.ts'
import type { IsoDate } from '../src/domain/types.ts'
import { chartRows } from '../src/modules/analytics/index.ts'
import type { ChartRows } from '../src/modules/analytics/index.ts'
import { STORE_ADDRESS } from '../src/modules/storage/addresses.ts'
import { cliArgs, failUsage } from './cliArgs.ts'

const CHART_FORMAT = 4

const MAIN_LIFTS_PICK = 'principais'
const MAIN_LIFTS_LABEL = 'Principais'
const exercisePick = (id: string): string => `exercise:${id}`

const SCHEMA = `
  CREATE TABLE export_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE exercises (id TEXT PRIMARY KEY, name TEXT NOT NULL, catalog INTEGER NOT NULL, principal INTEGER NOT NULL);
  CREATE TABLE exercise_picks (pick TEXT NOT NULL, label TEXT NOT NULL, sort INTEGER NOT NULL, exercise_id TEXT);
  CREATE TABLE sessions (session_id TEXT PRIMARY KEY, date TEXT NOT NULL, week TEXT NOT NULL, day TEXT, done_sets INTEGER NOT NULL, cardio_minutes INTEGER NOT NULL);
  CREATE TABLE sets (session_id TEXT NOT NULL, date TEXT NOT NULL, week TEXT NOT NULL, exercise_id TEXT NOT NULL, exercise TEXT NOT NULL, catalog INTEGER NOT NULL, day TEXT, role TEXT, role_label TEXT, role_order INTEGER, kg REAL, reps INTEGER NOT NULL, rir INTEGER, rir_min INTEGER, rir_max INTEGER, light INTEGER, e1rm REAL);
  CREATE TABLE set_muscles (session_id TEXT NOT NULL, date TEXT NOT NULL, week TEXT NOT NULL, exercise_id TEXT NOT NULL, muscle TEXT NOT NULL, muscle_label TEXT NOT NULL, sets REAL NOT NULL);
  CREATE TABLE pains (session_id TEXT NOT NULL, date TEXT NOT NULL, week TEXT NOT NULL, exercise_id TEXT NOT NULL, exercise TEXT NOT NULL, pain INTEGER NOT NULL);
  CREATE TABLE planned (week TEXT NOT NULL, exercise_id TEXT NOT NULL, exercise TEXT NOT NULL, role TEXT NOT NULL, role_label TEXT NOT NULL, sets INTEGER NOT NULL, light INTEGER NOT NULL);
  CREATE INDEX sets_week ON sets (week);
  CREATE INDEX sets_exercise ON sets (exercise, date);
  CREATE INDEX set_muscles_week ON set_muscles (week);
`

interface ExportRequest {
  readonly from: string
  readonly to: string
  readonly test: boolean
  readonly today: IsoDate
}

const flag = (b: boolean): number => (b ? 1 : 0)

const roleOrder = (role: Role): number => ROLES.indexOf(role) + 1

function readTreino(path: string) {
  if (!existsSync(path)) throw new Error(`no Treino database at ${path}`)
  return readDiskStoreRows(path)
}

function lastStamp(path: string): string | null {
  if (!existsSync(path)) return null
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    const table = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'export_meta'").get()
    if (table === undefined) return null
    const row = db.prepare("SELECT value FROM export_meta WHERE key = 'stamp'").get()
    return isRecord(row) && typeof row.value === 'string' ? row.value : null
  } finally {
    db.close()
  }
}

function writeRows(db: DatabaseSync, rows: ChartRows, stamp: string): void {
  db.prepare("INSERT INTO export_meta (key, value) VALUES ('stamp', ?)").run(stamp)
  const exercise = db.prepare('INSERT INTO exercises VALUES (?, ?, ?, ?)')
  for (const e of rows.exercises) exercise.run(e.id, e.name, flag(e.catalog), flag(e.principal))
  const pick = db.prepare('INSERT INTO exercise_picks VALUES (?, ?, ?, ?)')
  pick.run(MAIN_LIFTS_PICK, MAIN_LIFTS_LABEL, 0, null)
  for (const e of rows.exercises) {
    if (e.principal) pick.run(MAIN_LIFTS_PICK, MAIN_LIFTS_LABEL, 0, e.id)
    pick.run(exercisePick(e.id), e.name, 1, e.id)
  }
  const session = db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?, ?, ?)')
  for (const s of rows.sessions) session.run(s.sessionId, s.date, s.week, s.day, s.doneSets, s.cardioMinutes)
  const set = db.prepare('INSERT INTO sets VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  for (const s of rows.sets) {
    const t = s.rirTarget
    set.run(s.sessionId, s.date, s.week, s.exerciseId, s.exercise, flag(s.catalog), s.day, s.role, s.role && ROLE_LABEL[s.role], s.role && roleOrder(s.role), s.kg, s.reps, s.rir, t?.min ?? null, t?.max ?? null, t ? flag(t.light) : null, s.oneRepMax)
  }
  const muscle = db.prepare('INSERT INTO set_muscles VALUES (?, ?, ?, ?, ?, ?, ?)')
  for (const m of rows.muscles) muscle.run(m.sessionId, m.date, m.week, m.exerciseId, m.muscle, MUSCLE_GROUP_LABEL[m.muscle], m.sets)
  const pain = db.prepare('INSERT INTO pains VALUES (?, ?, ?, ?, ?, ?)')
  for (const p of rows.pains) pain.run(p.sessionId, p.date, p.week, p.exerciseId, p.exercise, p.pain)
  const planned = db.prepare('INSERT INTO planned VALUES (?, ?, ?, ?, ?, ?, ?)')
  for (const p of rows.planned) planned.run(p.week, p.exerciseId, p.exercise, p.role, ROLE_LABEL[p.role], p.sets, flag(p.light))
}

export function exportCharts({ from, to, test, today }: ExportRequest): 'written' | 'unchanged' {
  const [input, output] = [dbPath({ test, db: resolve(from) }), resolve(to)]
  if (sameFile(input, output)) throw new Error('the chart database cannot be the Treino database')
  if (isRealDatabase(output)) throw new Error(`refusing to write over ${output}: it is the real database`)

  const stores = readTreino(input)
  const stamp = JSON.stringify({ format: CHART_FORMAT, week: mondayOf(today), revs: Object.fromEntries(stores.map((s) => [s.key, s.rev])) })
  if (lastStamp(output) === stamp) return 'unchanged'

  const text = (address: string): string | null => stores.find((s) => s.key === address)?.doc ?? null
  const rows = chartRows({ exercises: text(STORE_ADDRESS.exercises), workoutPlans: text(STORE_ADDRESS.workoutPlans), workoutSessions: text(STORE_ADDRESS.workoutSessions) }, today)

  const temp = join(dirname(output), `.${basename(output)}.${process.pid}.tmp`)
  rmSync(temp, { force: true })
  const db = new DatabaseSync(temp)
  try {
    db.exec(SCHEMA)
    db.exec('BEGIN')
    writeRows(db, rows, stamp)
    db.exec('COMMIT')
  } finally {
    db.close()
  }
  renameSync(temp, output)
  return 'written'
}

if (import.meta.main) {
  const usage = 'node scripts/analytics-export.ts <treino.sqlite> <chart.sqlite>'
  const { positionals } = cliArgs(usage, { allowPositionals: true, options: {} })
  const [from, to] = positionals
  if (positionals.length !== 2 || from === undefined || to === undefined) failUsage(usage, 'needs the Treino database and the chart database')
  try {
    const result = exportCharts({ from, to, test: testMode(process.env), today: toIsoDate(new Date()) })
    console.log(`analytics-export: ${result} ${resolve(to)}`)
  } catch (e) {
    console.error('analytics-export failed:', e instanceof Error ? e.message : e)
    process.exit(1)
  }
}
