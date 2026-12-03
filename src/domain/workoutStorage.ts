import { isRating } from './rating.ts'
import { parseIsoDate } from './dates.ts'
import { atTime, MIDDAY, parseOptionalNote, parseTimedNote } from './notes.ts'
import type { TimedNote } from './notes.ts'
import { isExerciseId, isWorkoutBlockId, isWorkoutDayId, isWorkoutPlanId, isWorkoutSessionId } from './ids.ts'
import { isRecord } from './records.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutPlanId } from './types.ts'
import { defaultBlockName, defaultDayName, defaultPlanName, nameKey, trimmedName } from './names.ts'
import { hasSplitDays, isRole, ROLE_WEEKS, splitForDayCount, SPLITS } from './splits.ts'
import { afterEffectFits, afterEffectKey, isBlockWeeks, isKg, isRepRange, isReps, isRir, isSetCount } from './workouts.ts'
import { isRunWeeks } from './blocks.ts'
import type { AfterEffect, BlockOf, CycleStart, Exercise, LoggedSet, PlannedExercise, PlanOf, SessionExercise, SetTarget, Split, WorkoutDay, WorkoutPlan, WorkoutPlanState, WorkoutSession } from './workouts.ts'

export const EXERCISES_SCHEMA_VERSION = 1
export const WORKOUT_PLANS_SCHEMA_VERSION = 4
export const WORKOUT_SESSIONS_SCHEMA_VERSION = 4

const V1_BLOCK_NAME = 'Bloco A'
const V1_BLOCK_WEEKS = 6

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

const EXERCISE_VERSIONS = [1] as const

export function parseExercises(raw: unknown): Exercise[] | null {
  const version = isRecord(raw) ? EXERCISE_VERSIONS.find((v) => v === raw.version) : undefined
  if (!isRecord(raw) || version === undefined) return null
  const exercises = parseList(raw.exercises, parseExercise, (e) => e.id)
  return exercises && new Set(exercises.map((e) => nameKey(e.name))).size === exercises.length ? exercises : null
}

const isOptionalExerciseId = (v: unknown): v is ExerciseId | null => v === null || isExerciseId(v)

const isSplit = (v: unknown): v is Split => typeof v === 'string' && Object.hasOwn(SPLITS, v)

function parseSince(raw: unknown): IsoDate | null | undefined {
  if (raw === undefined || raw === null) return undefined
  return typeof raw === 'string' ? parseIsoDate(raw) : null
}

function parsePlanned(raw: unknown, legacyIndex: number | null): PlannedExercise | null {
  if (!isRecord(raw) || !isExerciseId(raw.exerciseId) || !isSetCount(raw.sets) || !isRepRange(raw.reps)) return null
  const role = legacyIndex === null ? raw.role : legacyIndex === 0 ? 'main' : 'isolation'
  if (!isRole(role)) return null
  const weeks = raw.weeks === undefined ? ROLE_WEEKS[role] : raw.weeks
  const since = parseSince(raw.since)
  if (!isRunWeeks(weeks) || since === null) return null
  return { exerciseId: raw.exerciseId, role, sets: raw.sets, reps: { min: raw.reps.min, max: raw.reps.max }, weeks, since: since ?? null }
}

function parseDay(raw: unknown, legacy: boolean): WorkoutDay | null {
  if (!isRecord(raw) || !isWorkoutDayId(raw.id) || typeof raw.name !== 'string') return null
  const exercises = parseList(raw.exercises, (r, i) => parsePlanned(r, legacy ? i : null), (p) => p.exerciseId)
  return exercises && { id: raw.id, name: trimmedName(raw.name) ?? '', exercises }
}

interface ReadBlock {
  readonly id: WorkoutBlockId
  readonly name: string
  readonly weeks: number
  readonly light: boolean
  readonly days: readonly WorkoutDay[]
}

interface ReadPlan {
  readonly id: WorkoutPlanId
  readonly name: string
  readonly split: Split | null
  readonly blocks: readonly ReadBlock[]
  readonly start: CycleStart | null
}

function parseBlock(raw: unknown, version: 2 | 3 | 4): ReadBlock | null {
  if (!isRecord(raw) || !isWorkoutBlockId(raw.id) || typeof raw.name !== 'string' || !isBlockWeeks(raw.weeks)) return null
  if (version === 4 && typeof raw.light !== 'boolean') return null
  const days = parseList(raw.days, (r) => parseDay(r, version === 2))
  return days && { id: raw.id, name: trimmedName(raw.name) ?? '', weeks: raw.weeks, light: raw.light === true && version === 4, days: withDefaultNames(days, defaultDayName) }
}

function parseStart(raw: unknown, blocks: readonly ReadBlock[]): CycleStart | null | undefined {
  if (raw === null) return undefined
  if (!isRecord(raw) || typeof raw.since !== 'string') return null
  const blockId = blocks.find((b) => b.id === raw.blockId)?.id
  const since = parseIsoDate(raw.since)
  return blockId && since ? { blockId, since } : null
}

function parsePlan(raw: unknown, version: 2 | 3 | 4): ReadPlan | null {
  const legacy = version === 2
  if (!isRecord(raw) || !isWorkoutPlanId(raw.id) || typeof raw.name !== 'string') return null
  const split = legacy ? null : isSplit(raw.split) ? raw.split : undefined
  if (split === undefined) return null
  const blocks = parseList(raw.blocks, (r) => parseBlock(r, version))
  if (!blocks || blocks.length === 0) return null
  const start = parseStart(raw.start, blocks)
  return start === null ? null : { id: raw.id, name: trimmedName(raw.name) ?? '', split, blocks: withDefaultNames(blocks, defaultBlockName), start: start ?? null }
}

function parsePlanV1(raw: unknown): ReadPlan | null {
  if (!isRecord(raw) || !isWorkoutPlanId(raw.id) || typeof raw.name !== 'string') return null
  const days = parseList(raw.days, (r) => parseDay(r, true))
  const blockId = `${raw.id}-b1`
  if (!days || !isWorkoutBlockId(blockId)) return null
  const block = { id: blockId, name: V1_BLOCK_NAME, weeks: V1_BLOCK_WEEKS, light: false, days: withDefaultNames(days, defaultDayName) }
  return { id: raw.id, name: trimmedName(raw.name) ?? '', split: null, blocks: [block], start: null }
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

function asSplit(plan: ReadPlan): WorkoutPlan | null {
  const split = plan.split ?? splitForDayCount(plan.blocks[0].days.length)
  if (!split) return null
  return split === 'ppf' ? checkedPlan(plan, 'ppf') : checkedPlan(plan, 'ul')
}

const isUnique = (ids: readonly string[]) => new Set(ids).size === ids.length

const PLAN_VERSIONS = [1, 2, 3, 4] as const

export function parseWorkoutPlans(raw: unknown): WorkoutPlanState | null {
  const version = isRecord(raw) ? PLAN_VERSIONS.find((v) => v === raw.version) : undefined
  if (!isRecord(raw) || version === undefined) return null
  const legacy = version < 3
  const parsed = parseList(raw.plans, version === 1 ? parsePlanV1 : (r) => parsePlan(r, version), (p) => p.id)
  if (!parsed) return null
  const read = withDefaultNames(parsed, defaultPlanName)
  if (!isUnique(read.flatMap((p) => p.blocks.map((b) => b.id)))) return null
  if (!read.every((p) => isUnique(p.blocks.flatMap((b) => b.days.map((d) => d.id))))) return null
  if (read.length > 0 ? !read.some((p) => p.id === raw.activePlanId) : raw.activePlanId !== null) return null
  const fitting = read.map(asSplit)
  if (!legacy && fitting.includes(null)) return null
  const plans = fitting.filter((p) => p !== null)
  const active = plans.find((p) => p.id === raw.activePlanId) ?? plans[0]
  return { plans, activePlanId: active?.id ?? null }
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

function parseSessionExercise(raw: unknown, legacy: boolean): SessionExercise | null {
  if (!isRecord(raw) || !isExerciseId(raw.exerciseId)) return null
  const sets = parseList(raw.sets, (r) => parseSet(r, legacy))
  const note = parseOptionalNote(raw.note)
  const target = raw.target === undefined || legacy ? undefined : parseTarget(raw.target)
  if (!sets || note === null || target === null) return null
  return { exerciseId: raw.exerciseId, sets, ...(target && { target }), ...(note && { note }) }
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

const SESSION_VERSIONS = [1, 2, 3, 4] as const

function parseSession(raw: unknown, version: (typeof SESSION_VERSIONS)[number]): WorkoutSession | null {
  if (!isRecord(raw) || !isWorkoutSessionId(raw.id) || typeof raw.date !== 'string') return null
  const date = parseIsoDate(raw.date)
  const { workoutDayId } = raw
  if (!date || (workoutDayId !== null && !isWorkoutDayId(workoutDayId))) return null
  if (raw.feel !== undefined && !isRating(raw.feel)) return null
  const note = version > 1 ? parseOptionalNote(raw.note) : typeof raw.notes === 'string' ? legacyNote(raw.notes, date) : null
  const exercises = parseList(raw.exercises, (r) => parseSessionExercise(r, version < 3), (e) => e.exerciseId)
  if (!exercises || note === null) return null
  const after = raw.after === undefined ? [] : parseList(raw.after, (r) => parseAfterEffect(r, { date, exercises }), afterEffectKey)
  if (!after) return null
  return {
    id: raw.id,
    date,
    workoutDayId,
    exercises,
    ...(note && { note }),
    ...(raw.feel !== undefined && { feel: raw.feel }),
    ...(after.length > 0 && { after }),
  }
}

export function parseWorkoutSessions(raw: unknown): WorkoutSession[] | null {
  const version = isRecord(raw) ? SESSION_VERSIONS.find((v) => v === raw.version) : undefined
  if (!isRecord(raw) || version === undefined) return null
  return parseList(raw.sessions, (r) => parseSession(r, version), (s) => s.id)
}
