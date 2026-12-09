import { parseIsoDate } from '../../../domain/dates.ts'
import { blockExercises } from '../../../domain/exerciseRuns.ts'
import { isExerciseId, isWorkoutBlockId, isWorkoutDayId, isWorkoutPlanId } from '../../../domain/ids.ts'
import { defaultBlockName, defaultDayName, defaultPlanName, withDefaultNames } from '../../../domain/names.ts'
import { isRecord } from '../../../domain/records.ts'
import { acceptedVersion, latestVersion } from '../../../domain/schemaVersions.ts'
import { forSplit, hasSplitDays, isRole, isSplit } from '../../../domain/splits.ts'
import type { WorkoutBlockId, WorkoutPlanId } from '../../../domain/types.ts'
import { parseList } from '../../../domain/workoutStorage.ts'
import { isBlockWeeks, isCardioMinutes, isCardioPlace, isRepRange, isRunWeeks, isSetCount } from '../../../domain/workouts.ts'
import type { BlockOf, CycleStart, ExerciseRun, PlannedCardio, PlannedExercise, PlanOf, Split, WorkoutDay, WorkoutPlan, WorkoutPlanState } from '../../../domain/workouts.ts'

const PLAN_VERSIONS = [5, 6] as const

export const WORKOUT_PLANS_SCHEMA_VERSION = latestVersion(PLAN_VERSIONS)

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
  return cardio === null ? null : { id: raw.id, name: raw.name, exercises, ...(cardio && { cardio }) }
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
  return { id: raw.id, name: raw.name, weeks: raw.weeks, light: raw.light, days: withDefaultNames(days, defaultDayName), runs }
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
  return start === null ? null : { id: raw.id, name: raw.name, split: raw.split, blocks: withDefaultNames(blocks, defaultBlockName), start: start ?? null }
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
export const plansToDoc = ({ plans, activePlanId }: WorkoutPlanState) => ({ plans, activePlanId })
