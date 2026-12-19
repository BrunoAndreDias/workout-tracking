import type { Rating } from './rating.ts'
import type { TimedNote } from './notes.ts'
import { MAX_TYPED } from './numbers.ts'
import { isRecord } from './records.ts'
import type { SplitTemplates } from './splits.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId, WorkoutPlanId, WorkoutSessionId } from './types.ts'

export interface Exercise {
  readonly id: ExerciseId
  readonly name: string
}

export function nameLookup(exercises: readonly Exercise[]): (id: ExerciseId) => string | undefined {
  const names = new Map(exercises.map((e) => [e.id, e.name]))
  return (id) => names.get(id)
}

export function knownNames(exercises: readonly Exercise[]): (id: ExerciseId) => string {
  const nameOf = nameLookup(exercises)
  return (id) => {
    const name = nameOf(id)
    if (name === undefined) throw new Error(`Unknown Exercise ${id}`)
    return name
  }
}

export function unknownExerciseId(exercises: readonly Exercise[], ids: readonly ExerciseId[]): ExerciseId | undefined {
  const known = new Set(exercises.map((e) => e.id))
  return ids.find((id) => !known.has(id))
}

export interface RepRange {
  readonly min: number
  readonly max: number
}

export const SPLIT_IDS = ['ulf', 'ul', 'ul2'] as const

export type Split = (typeof SPLIT_IDS)[number]

export const ROLES = ['main', 'secondary', 'isolation', 'abs'] as const

export type Role = (typeof ROLES)[number]

export interface PlannedExercise {
  readonly exerciseId: ExerciseId
  readonly role: Role
  readonly sets: number
  readonly reps: RepRange
}

export interface ExerciseRun {
  readonly exerciseId: ExerciseId
  readonly weeks: number | null
  readonly since: IsoDate
  readonly kept?: IsoDate
}

export interface PlannedCardio {
  readonly minutes: number
  readonly at: number
}

export type PlannedSuperset = readonly ExerciseId[]

export interface WorkoutDay {
  readonly id: WorkoutDayId
  readonly name: string
  readonly exercises: readonly PlannedExercise[]
  readonly cardio?: PlannedCardio
  readonly supersets?: readonly PlannedSuperset[]
}

type Each<T, V> = { readonly [K in keyof T]: V }

export type DaysOf<S extends Split> = S extends Split ? Each<SplitTemplates[S]['days'], WorkoutDay> : never

export interface RirRange {
  readonly min: number
  readonly max: number
}

export interface RirTarget extends RirRange {
  readonly light: boolean
}

export interface BlockOf<S extends Split> {
  readonly id: WorkoutBlockId
  readonly name: string
  readonly weeks: number
  readonly lightEvery: number | null
  readonly days: DaysOf<S>
  readonly runs: readonly ExerciseRun[]
}

export interface CycleStart {
  readonly blockId: WorkoutBlockId
  readonly since: IsoDate
}

export interface EarlyLightWeek {
  readonly from: IsoDate
  readonly exerciseIds: readonly ExerciseId[] | null
}

export interface PlanOf<S extends Split> {
  readonly id: WorkoutPlanId
  readonly name: string
  readonly split: S
  readonly blocks: readonly [BlockOf<S>, ...BlockOf<S>[]]
  readonly start: CycleStart | null
  readonly earlyLight: readonly EarlyLightWeek[]
}

export type WorkoutPlan = PlanOf<'ulf'> | PlanOf<'ul'> | PlanOf<'ul2'>
export type WorkoutBlock = WorkoutPlan['blocks'][number]

export type PendingSet = { readonly done: false; readonly kg: number | null; readonly reps: number | null; readonly rir: number | null }
export type DoneSet = { readonly done: true; readonly kg: number | null; readonly reps: number; readonly rir: number | null }
export type LoggedSet = PendingSet | DoneSet

export interface SetTarget {
  readonly kg: number | null
  readonly reps: number
  readonly rir: number
  readonly rirMax?: number
  readonly light?: true
}

export const aimedAt = (t: SetTarget): RirTarget => ({ min: t.rir, max: t.rirMax ?? t.rir, light: t.light === true })

export type PlannedAtStart = Pick<PlannedExercise, 'role' | 'sets' | 'reps'>

export interface SessionExercise {
  readonly exerciseId: ExerciseId
  readonly sets: readonly LoggedSet[]
  readonly target?: SetTarget
  readonly reason?: string
  readonly planned?: PlannedAtStart
  readonly note?: TimedNote
  readonly rir?: number
  readonly pain?: number
  readonly lowerLoad?: true
}

export const resolvedRir = (set: LoggedSet, exercise: SessionExercise): number | null => set.rir ?? exercise.rir ?? null

export interface AfterEffect {
  readonly date: IsoDate
  readonly exerciseId: ExerciseId | null
  readonly note: TimedNote
}

export type SessionCardio = { readonly done: false; readonly minutes: number | null; readonly at: number } | { readonly done: true; readonly minutes: number; readonly at: number }

export interface SupersetMember {
  readonly exerciseId: ExerciseId
  readonly offset: number
}

export type Superset = readonly SupersetMember[]

export interface WorkoutSession {
  readonly id: WorkoutSessionId
  readonly date: IsoDate
  readonly workoutDayId: WorkoutDayId | null
  readonly dayName?: string
  readonly exercises: readonly SessionExercise[]
  readonly cardio?: SessionCardio
  readonly supersets?: readonly Superset[]
  readonly note?: TimedNote
  readonly feel?: Rating
  readonly after?: readonly AfterEffect[]
}

export const afterEffectFits = (session: { readonly date: IsoDate; readonly exercises: readonly Pick<SessionExercise, 'exerciseId'>[] }, date: IsoDate, exerciseId: ExerciseId | null): boolean =>
  date > session.date && (exerciseId === null || session.exercises.some((e) => e.exerciseId === exerciseId))

export const afterEffectKey = (a: Pick<AfterEffect, 'date' | 'exerciseId'>): string => `${a.date} ${a.exerciseId}`

export const planExerciseIds = (plans: readonly WorkoutPlan[]): ExerciseId[] =>
  plans.flatMap((p) => p.blocks.flatMap((b) => [...b.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)), ...b.runs.map((r) => r.exerciseId)]))

export const sessionExerciseIds = (sessions: readonly WorkoutSession[]): ExerciseId[] => sessions.flatMap((s) => s.exercises.map((e) => e.exerciseId))

export interface WorkoutPlanState {
  readonly plans: readonly WorkoutPlan[]
  readonly activePlanId: WorkoutPlanId | null
}

export interface WorkoutState extends WorkoutPlanState {
  readonly exercises: readonly Exercise[]
  readonly sessions: readonly WorkoutSession[]
}

export const EMPTY_SET: PendingSet = { done: false, reps: null, kg: null, rir: null }

const MAX_RIR = 10
const MAX_PAIN = 10
const PAIN_LIMIT = 5
export const MAX_BLOCK_WEEKS = 52

export function parseRepRange(text: string): RepRange | null {
  const m = /^\s*(\d+)\s*(?:[-–a]\s*(\d+)\s*)?$/.exec(text)
  if (!m) return null
  const min = Number(m[1])
  const range = { min, max: m[2] === undefined ? min : Number(m[2]) }
  return isRepRange(range) ? range : null
}

export const isDone = (set: LoggedSet): set is DoneSet => set.done

export const doneSets = (exercise: SessionExercise): number => exercise.sets.filter(isDone).length

export function loggedCounts(session: WorkoutSession): { exercises: number; sets: number } {
  const done = session.exercises.map(doneSets)
  return { exercises: done.filter((n) => n > 0).length, sets: done.reduce((a, b) => a + b, 0) }
}

export const emptyWorkouts = (): WorkoutState => ({ exercises: [], plans: [], activePlanId: null, sessions: [] })

const isWhole = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

export const isBlockWeeks = (v: unknown): v is number => isWhole(v, 1, MAX_BLOCK_WEEKS)

export const isRunWeeks = (weeks: unknown): weeks is number | null => weeks === null || isBlockWeeks(weeks)

export const isLightEvery = (every: unknown): every is number | null => every === null || isBlockWeeks(every)

export function findDay(plans: readonly WorkoutPlan[], dayId: WorkoutDayId): WorkoutDay | undefined {
  for (const plan of plans) {
    for (const block of plan.blocks) {
      const day = block.days.find((d) => d.id === dayId)
      if (day) return day
    }
  }
  return undefined
}

export const isKg = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_TYPED

export const isReps = (v: unknown): v is number => isWhole(v, 0, MAX_TYPED)

export const isRir = (v: unknown): v is number => isWhole(v, 0, MAX_RIR)

export const isPain = (v: unknown): v is number => isWhole(v, 0, MAX_PAIN)

export const isPainful = (pain: number | null | undefined): pain is number => pain !== null && pain !== undefined && pain > PAIN_LIMIT

export const isSetCount = (v: unknown): v is number => isWhole(v, 1, MAX_TYPED)

export const isCardioMinutes = (v: unknown): v is number => isWhole(v, 1, MAX_TYPED)

export const isLoggedCardioMinutes = (v: unknown): v is number => isWhole(v, 0, MAX_TYPED)

export const isCardioPlace = (v: unknown, rows: number): v is number => isWhole(v, 0, rows)

export function isRepRange(v: unknown): v is RepRange {
  if (!isRecord(v)) return false
  const { min, max } = v
  return isWhole(min, 1, MAX_TYPED) && isWhole(max, min, MAX_TYPED)
}
