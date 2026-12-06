import { isRating } from './rating.ts'
import { parseIsoDate } from './dates.ts'
import { atTime, MIDDAY, parseOptionalNote, parseTimedNote } from './notes.ts'
import type { TimedNote } from './notes.ts'
import { isExerciseId, isWorkoutBlockId, isWorkoutDayId, isWorkoutPlanId, isWorkoutSessionId } from './ids.ts'
import { isRecord } from './records.ts'
import { acceptedVersion, latestVersion } from './schemaVersions.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutPlanId } from './types.ts'
import { defaultBlockName, defaultDayName, defaultPlanName, nameKey, trimmedName } from './names.ts'
import { forSplit, hasSplitDays, isRole, isSplit } from './splits.ts'
import { blockExercises } from './exerciseRuns.ts'
import { afterEffectFits, afterEffectKey, isBlockWeeks, isCardioMinutes, isCardioPlace, isKg, isLoggedCardioMinutes, isRepRange, isReps, isRir, isRunWeeks, isSetCount } from './workouts.ts'
import type { AfterEffect, BlockOf, CycleStart, Exercise, ExerciseRun, LoggedSet, PlannedCardio, PlannedExercise, PlanOf, SessionCardio, SessionExercise, SetTarget, Split, WorkoutDay, WorkoutPlan, WorkoutPlanState, WorkoutSession } from './workouts.ts'

const EXERCISE_VERSIONS = [1] as const
const PLAN_VERSIONS = [5, 6] as const
const SESSION_VERSIONS = [1, 2, 3, 4, 5, 6] as const

export const EXERCISES_SCHEMA_VERSION = latestVersion(EXERCISE_VERSIONS)
export const WORKOUT_PLANS_SCHEMA_VERSION = latestVersion(PLAN_VERSIONS)
export const WORKOUT_SESSIONS_SCHEMA_VERSION = latestVersion(SESSION_VERSIONS)

function withDefaultNames<T extends { readonly name: string }>(items: readonly T[], defaultName: (index: number) => string): T[] {
  const taken = new Set(items.map((item) => item.name))
  return items.map((item, i) => {
    if (item.name !== '') return item
    let n = i
    while (taken.has(defaultName(n))) n++
    const name = defaultName(n)
    taken.add(name)
    return { ...item, name }
  })
}

function parseList<T>(raw: unknown, parse: (raw: unknown, index: number) => T | null, key?: (item: T) => string): T[] | null {
  if (!Array.isArray(raw)) return null
  const items = []
  for (const [i, r] of raw.entries()) {
    const item = parse(r, i)
    if (!item) return null
    items.push(item)
  }
  return key && new Set(items.map(key)).size !== items.length ? null : items
}

function parseExercise(raw: unknown): Exercise | null {
  if (!isRecord(raw) || !isExerciseId(raw.id) || typeof raw.name !== 'string' || raw.name.trim() === '') return null
  return { id: raw.id, name: raw.name }
}

export function parseExercises(raw: unknown): Exercise[] | null {
  if (!isRecord(raw) || acceptedVersion(raw, EXERCISE_VERSIONS) === undefined) return null
  const exercises = parseList(raw.exercises, parseExercise, (e) => e.id)
  return exercises && new Set(exercises.map((e) => nameKey(e.name))).size === exercises.length ? exercises : null
}

const isOptionalExerciseId = (v: unknown): v is ExerciseId | null => v === null || isExerciseId(v)

function parsePlanned(raw: unknown): PlannedExercise | null {
  if (!isRecord(raw) || !isExerciseId(raw.exerciseId) || !isRole(raw.role) || !isSetCount(raw.sets) || !isRepRange(raw.reps)) return null
  return { exerciseId: raw.exerciseId, role: raw.role, sets: raw.sets, reps: { min: raw.reps.min, max: raw.reps.max } }
}

function parseRun(raw: unknown): ExerciseRun | null {
  if (!isRecord(raw) || !isExerciseId(raw.exerciseId) || !isRunWeeks(raw.weeks) || typeof raw.since !== 'string') return null
  const since = parseIsoDate(raw.since)
  return since && { exerciseId: raw.exerciseId, weeks: raw.weeks, since }
}

type PlanVersion = (typeof PLAN_VERSIONS)[number]

export const isRetiredPlans = (raw: unknown): boolean => isRecord(raw) && typeof raw.version === 'number' && raw.version < PLAN_VERSIONS[0]

function parseCardio(raw: unknown, rows: number): PlannedCardio | null | undefined {
  if (raw === undefined) return undefined
  if (!isRecord(raw) || !isCardioMinutes(raw.minutes) || !isCardioPlace(raw.at, rows)) return null
  return { minutes: raw.minutes, at: raw.at }
}

function parseDay(raw: unknown, version: PlanVersion): WorkoutDay | null {
  if (!isRecord(raw) || !isWorkoutDayId(raw.id) || typeof raw.name !== 'string') return null
  const exercises = parseList(raw.exercises, parsePlanned, (p) => p.exerciseId)
  if (!exercises) return null
  const cardio = version > 5 ? parseCardio(raw.cardio, exercises.length) : undefined
  return cardio === null ? null : { id: raw.id, name: trimmedName(raw.name) ?? '', exercises, ...(cardio && { cardio }) }
}

interface ReadBlock {
  readonly id: WorkoutBlockId
  readonly name: string
  readonly weeks: number
  readonly light: boolean
  readonly days: readonly WorkoutDay[]
  readonly runs: readonly ExerciseRun[]
}

interface ReadPlan {
  readonly id: WorkoutPlanId
  readonly name: string
  readonly split: Split
  readonly blocks: readonly ReadBlock[]
  readonly start: CycleStart | null
}

const sameIds = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id) => b.includes(id))

function parseBlock(raw: unknown, version: PlanVersion): ReadBlock | null {
  if (!isRecord(raw) || !isWorkoutBlockId(raw.id) || typeof raw.name !== 'string' || !isBlockWeeks(raw.weeks) || typeof raw.light !== 'boolean') return null
  const days = parseList(raw.days, (r) => parseDay(r, version))
  const runs = parseList(raw.runs, parseRun, (r) => r.exerciseId)
  if (!days || !runs) return null
  if (!sameIds(blockExercises({ days }), runs.map((r) => r.exerciseId))) return null
  return { id: raw.id, name: trimmedName(raw.name) ?? '', weeks: raw.weeks, light: raw.light, days: withDefaultNames(days, defaultDayName), runs }
}

function parseStart(raw: unknown, blocks: readonly ReadBlock[]): CycleStart | null | undefined {
  if (raw === null) return undefined
  if (!isRecord(raw) || typeof raw.since !== 'string') return null
  const blockId = blocks.find((b) => b.id === raw.blockId)?.id
  const since = parseIsoDate(raw.since)
  return blockId && since ? { blockId, since } : null
}

function parsePlan(raw: unknown, version: PlanVersion): ReadPlan | null {
  if (!isRecord(raw) || !isWorkoutPlanId(raw.id) || typeof raw.name !== 'string' || !isSplit(raw.split)) return null
  const blocks = parseList(raw.blocks, (r) => parseBlock(r, version))
  if (!blocks || blocks.length === 0) return null
  const start = parseStart(raw.start, blocks)
  return start === null ? null : { id: raw.id, name: trimmedName(raw.name) ?? '', split: raw.split, blocks: withDefaultNames(blocks, defaultBlockName), start: start ?? null }
}

function checkedPlan<S extends Split>(plan: ReadPlan, split: S): PlanOf<S> | null {
  const blocks: BlockOf<S>[] = []
  for (const block of plan.blocks) {
    if (!hasSplitDays(split, block.days)) return null
    blocks.push({ ...block, days: block.days })
  }
  const [first, ...rest] = blocks
  return first ? { ...plan, split, blocks: [first, ...rest] } : null
}

const asSplit = (plan: ReadPlan): WorkoutPlan | null => forSplit(plan.split, (split) => checkedPlan(plan, split))

const isUnique = (ids: readonly string[]) => new Set(ids).size === ids.length

export function parseWorkoutPlans(raw: unknown): WorkoutPlanState | null {
  if (!isRecord(raw)) return null
  const version = acceptedVersion(raw, PLAN_VERSIONS)
  if (version === undefined) return null
  const parsed = parseList(raw.plans, (r) => parsePlan(r, version), (p) => p.id)
  if (!parsed) return null
  const read = withDefaultNames(parsed, defaultPlanName)
  if (!isUnique(read.flatMap((p) => p.blocks.map((b) => b.id)))) return null
  if (!read.every((p) => isUnique(p.blocks.flatMap((b) => b.days.map((d) => d.id))))) return null
  if (read.length > 0 ? !read.some((p) => p.id === raw.activePlanId) : raw.activePlanId !== null) return null
  const plans = read.map(asSplit)
  if (plans.includes(null)) return null
  const kept = plans.filter((p) => p !== null)
  return { plans: kept, activePlanId: kept.find((p) => p.id === raw.activePlanId)?.id ?? null }
}

function parseSet(raw: unknown, legacy: boolean): LoggedSet | null {
  if (!isRecord(raw) || (raw.reps !== null && !isReps(raw.reps)) || (raw.kg !== null && !isKg(raw.kg))) return null
  if (legacy) return raw.reps === null ? { done: false, kg: raw.kg, reps: null, rir: null } : { done: true, kg: raw.kg, reps: raw.reps, rir: null }
  if (raw.rir !== null && !isRir(raw.rir)) return null
  if (raw.done === true && raw.reps !== null) return { done: true, kg: raw.kg, reps: raw.reps, rir: raw.rir }
  return raw.done === false ? { done: false, kg: raw.kg, reps: raw.reps, rir: raw.rir } : null
}

function parseTarget(raw: unknown): SetTarget | null {
  if (!isRecord(raw) || (raw.kg !== null && !isKg(raw.kg)) || !isReps(raw.reps) || !isRir(raw.rir)) return null
  if (raw.rirMax !== undefined && (!isRir(raw.rirMax) || raw.rirMax <= raw.rir)) return null
  if (raw.light !== undefined && raw.light !== true) return null
  return { kg: raw.kg, reps: raw.reps, rir: raw.rir, ...(raw.rirMax !== undefined && { rirMax: raw.rirMax }), ...(raw.light && { light: true }) }
}

function parseReason(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined
  if (typeof raw !== 'string') return null
  return raw === '' ? undefined : raw
}

function parseSessionExercise(raw: unknown, version: (typeof SESSION_VERSIONS)[number]): SessionExercise | null {
  if (!isRecord(raw) || !isExerciseId(raw.exerciseId)) return null
  const sets = parseList(raw.sets, (r) => parseSet(r, version < 3))
  const note = parseOptionalNote(raw.note)
  const target = raw.target === undefined || version < 3 ? undefined : parseTarget(raw.target)
  const reason = version > 4 ? parseReason(raw.reason) : undefined
  if (!sets || note === null || target === null || reason === null) return null
  return { exerciseId: raw.exerciseId, sets, ...(target && { target }), ...(reason && { reason }), ...(note && { note }) }
}

function legacyNote(notes: string, date: IsoDate): TimedNote | undefined {
  if (notes.trim() === '') return undefined
  const at = atTime(date, MIDDAY)
  return { text: notes, createdAt: at, updatedAt: at }
}

function parseAfterEffect(raw: unknown, session: { date: IsoDate; exercises: readonly SessionExercise[] }): AfterEffect | null {
  if (!isRecord(raw) || typeof raw.date !== 'string') return null
  const date = parseIsoDate(raw.date)
  const note = parseTimedNote(raw.note)
  if (!date || !note || !isOptionalExerciseId(raw.exerciseId) || !afterEffectFits(session, date, raw.exerciseId)) return null
  return { date, exerciseId: raw.exerciseId, note }
}

function parseSessionCardio(raw: unknown, rows: number): SessionCardio | null | undefined {
  if (raw === undefined) return undefined
  if (!isRecord(raw) || !isCardioPlace(raw.at, rows) || (raw.minutes !== null && !isLoggedCardioMinutes(raw.minutes))) return null
  if (raw.done === true && raw.minutes !== null) return { done: true, minutes: raw.minutes, at: raw.at }
  return raw.done === false ? { done: false, minutes: raw.minutes, at: raw.at } : null
}

function parseSession(raw: unknown, version: (typeof SESSION_VERSIONS)[number]): WorkoutSession | null {
  if (!isRecord(raw) || !isWorkoutSessionId(raw.id) || typeof raw.date !== 'string') return null
  const date = parseIsoDate(raw.date)
  const { workoutDayId } = raw
  if (!date || (workoutDayId !== null && !isWorkoutDayId(workoutDayId))) return null
  if (raw.feel !== undefined && !isRating(raw.feel)) return null
  const note = version > 1 ? parseOptionalNote(raw.note) : typeof raw.notes === 'string' ? legacyNote(raw.notes, date) : null
  const exercises = parseList(raw.exercises, (r) => parseSessionExercise(r, version), (e) => e.exerciseId)
  if (!exercises || note === null) return null
  const after = raw.after === undefined ? [] : parseList(raw.after, (r) => parseAfterEffect(r, { date, exercises }), afterEffectKey)
  const cardio = version > 5 ? parseSessionCardio(raw.cardio, exercises.length) : undefined
  if (!after || cardio === null) return null
  return {
    id: raw.id,
    date,
    workoutDayId,
    exercises,
    ...(cardio && { cardio }),
    ...(note && { note }),
    ...(raw.feel !== undefined && { feel: raw.feel }),
    ...(after.length > 0 && { after }),
  }
}

export function parseWorkoutSessions(raw: unknown): WorkoutSession[] | null {
  if (!isRecord(raw)) return null
  const version = acceptedVersion(raw, SESSION_VERSIONS)
  if (version === undefined) return null
  return parseList(raw.sessions, (r) => parseSession(r, version), (s) => s.id)
}
