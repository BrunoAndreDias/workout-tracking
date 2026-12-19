import { parseIsoDate } from '../../../domain/dates.ts'
import { isExerciseId, isWorkoutBlockId, isWorkoutDayId, isWorkoutPlanId } from '../../../domain/ids.ts'
import { defaultBlockName, defaultDayName, defaultPlanName, withDefaultNames } from '../../../domain/names.ts'
import { isRecord } from '../../../domain/records.ts'
import { acceptedVersion, latestVersion } from '../../../domain/schemaVersions.ts'
import { ACCESSORY_WEEKS, forSplit, hasSplitDays, isRole, isSplit } from '../../../domain/splits.ts'
import type { IsoDate, WorkoutBlockId, WorkoutPlanId } from '../../../domain/types.ts'
import { parseList } from '../../../domain/workoutStorage.ts'
import type { BlockOf, CycleStart, EarlyLightWeek, ExerciseRun, PlannedCardio, PlannedExercise, PlannedSuperset, PlanOf, RepRange, Split, WorkoutDay, WorkoutPlan, WorkoutPlanState } from '../../../domain/workouts.ts'
import { brokenPlanRule } from './check.ts'
import { readOf, refusedBy, STORED_RULES } from '../../../domain/storedRead.ts'
import type { StoredRead } from '../../../domain/storedRead.ts'

const PLAN_VERSIONS = [5, 6, 7, 8, 9, 10, 11] as const

const CARDIO_SINCE = 6

export const UPPER_LOWER_SINCE = 7

const LIGHT_EVERY_SINCE = 8

const STALL_REVIEW_SINCE = 9

const EARLY_LIGHT_SINCE = 10

const SUPERSETS_SINCE = 11

const OLD_ACCESSORY_WEEKS = 8

export const WORKOUT_PLANS_SCHEMA_VERSION = latestVersion(PLAN_VERSIONS)

const isNumber = (v: unknown): v is number => typeof v === 'number'

function parseReps(raw: unknown): RepRange | null {
  return isRecord(raw) && isNumber(raw.min) && isNumber(raw.max) ? { min: raw.min, max: raw.max } : null
}

function parsePlanned(raw: unknown): PlannedExercise | null {
  if (!isRecord(raw) || !isExerciseId(raw.exerciseId) || !isRole(raw.role) || !isNumber(raw.sets)) return null
  const reps = parseReps(raw.reps)
  return reps && { exerciseId: raw.exerciseId, role: raw.role, sets: raw.sets, reps }
}

type PlanVersion = (typeof PLAN_VERSIONS)[number]

function parseKept(raw: unknown, version: PlanVersion): IsoDate | null | undefined {
  if (version < STALL_REVIEW_SINCE || raw === undefined) return undefined
  return typeof raw === 'string' ? parseIsoDate(raw) : null
}

const runWeeks = (weeks: number | null, version: PlanVersion): number | null => (version < STALL_REVIEW_SINCE && weeks === OLD_ACCESSORY_WEEKS ? ACCESSORY_WEEKS : weeks)

function parseRun(raw: unknown, version: PlanVersion): ExerciseRun | null {
  if (!isRecord(raw) || !isExerciseId(raw.exerciseId) || !(raw.weeks === null || isNumber(raw.weeks)) || typeof raw.since !== 'string') return null
  const since = parseIsoDate(raw.since)
  const kept = parseKept(raw.kept, version)
  if (!since || kept === null) return null
  return { exerciseId: raw.exerciseId, weeks: runWeeks(raw.weeks, version), since, ...(kept && { kept }) }
}

export const isRetiredPlans = (raw: unknown): boolean => isRecord(raw) && typeof raw.version === 'number' && raw.version < PLAN_VERSIONS[0]

function parseCardio(raw: unknown): PlannedCardio | null | undefined {
  if (raw === undefined) return undefined
  if (!isRecord(raw) || !isNumber(raw.minutes) || !isNumber(raw.at)) return null
  return { minutes: raw.minutes, at: raw.at }
}

function parseSupersets(raw: unknown, version: PlanVersion): readonly PlannedSuperset[] | null | undefined {
  if (version < SUPERSETS_SINCE || raw === undefined) return undefined
  return parseList(raw, (s) => parseList(s, (id) => (isExerciseId(id) ? id : null)))
}

function parseDay(raw: unknown, version: PlanVersion): WorkoutDay | null {
  if (!isRecord(raw) || !isWorkoutDayId(raw.id) || typeof raw.name !== 'string') return null
  const exercises = parseList(raw.exercises, parsePlanned)
  if (!exercises) return null
  const cardio = version >= CARDIO_SINCE ? parseCardio(raw.cardio) : undefined
  const supersets = parseSupersets(raw.supersets, version)
  return cardio === null || supersets === null ? null : { id: raw.id, name: raw.name, exercises, ...(cardio && { cardio }), ...(supersets && { supersets }) }
}

interface ReadBlock {
  readonly id: WorkoutBlockId
  readonly name: string
  readonly weeks: number
  readonly lightEvery: number | null
  readonly days: readonly WorkoutDay[]
  readonly runs: readonly ExerciseRun[]
}

interface ReadPlan {
  readonly id: WorkoutPlanId
  readonly name: string
  readonly split: Split
  readonly blocks: readonly ReadBlock[]
  readonly start: CycleStart | null
  readonly earlyLight: readonly EarlyLightWeek[]
}

function parseLightEvery(raw: Record<string, unknown>, version: PlanVersion): number | null | undefined {
  if (version >= LIGHT_EVERY_SINCE) return raw.lightEvery === null || isNumber(raw.lightEvery) ? raw.lightEvery : undefined
  if (typeof raw.light !== 'boolean') return undefined
  return raw.light ? 1 : null
}

function parseBlock(raw: unknown, version: PlanVersion): ReadBlock | null {
  if (!isRecord(raw) || !isWorkoutBlockId(raw.id) || typeof raw.name !== 'string' || !isNumber(raw.weeks)) return null
  const lightEvery = parseLightEvery(raw, version)
  const days = parseList(raw.days, (r) => parseDay(r, version))
  const runs = parseList(raw.runs, (r) => parseRun(r, version))
  if (lightEvery === undefined || !days || !runs) return null
  return { id: raw.id, name: raw.name, weeks: raw.weeks, lightEvery, days: withDefaultNames(days, defaultDayName), runs }
}

function parseStart(raw: unknown): CycleStart | null | undefined {
  if (raw === null) return undefined
  if (!isRecord(raw) || !isWorkoutBlockId(raw.blockId) || typeof raw.since !== 'string') return null
  const since = parseIsoDate(raw.since)
  return since && { blockId: raw.blockId, since }
}

function parseEarlyLightWeek(raw: unknown): EarlyLightWeek | null {
  if (!isRecord(raw) || typeof raw.from !== 'string') return null
  const from = parseIsoDate(raw.from)
  if (!from) return null
  if (raw.exerciseIds === null) return { from, exerciseIds: null }
  const exerciseIds = parseList(raw.exerciseIds, (r) => (isExerciseId(r) ? r : null))
  return exerciseIds && { from, exerciseIds }
}

function parseEarlyLight(raw: unknown, version: PlanVersion): readonly EarlyLightWeek[] | null {
  if (version < EARLY_LIGHT_SINCE || raw === undefined) return []
  return parseList(raw, parseEarlyLightWeek)
}

function parseSplit(raw: unknown, version: PlanVersion): Split | null {
  if (version >= UPPER_LOWER_SINCE) return isSplit(raw) ? raw : null
  if (raw === 'ppf') return 'ulf'
  return raw === 'ul' ? raw : null
}

function parsePlan(raw: unknown, version: PlanVersion): ReadPlan | null {
  if (!isRecord(raw) || !isWorkoutPlanId(raw.id) || typeof raw.name !== 'string') return null
  const split = parseSplit(raw.split, version)
  const blocks = parseList(raw.blocks, (r) => parseBlock(r, version))
  const earlyLight = parseEarlyLight(raw.earlyLight, version)
  if (!split || !blocks || !earlyLight) return null
  const start = parseStart(raw.start)
  return start === null ? null : { id: raw.id, name: raw.name, split, blocks: withDefaultNames(blocks, defaultBlockName), start: start ?? null, earlyLight }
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

const typedPlan = (plan: ReadPlan): WorkoutPlan | null => forSplit(plan.split, (split) => checkedPlan(plan, split))

function shapedPlans(raw: Record<string, unknown>, version: PlanVersion): WorkoutPlanState | null {
  const parsed = parseList(raw.plans, (r) => parsePlan(r, version))
  if (!parsed || !(raw.activePlanId === null || isWorkoutPlanId(raw.activePlanId))) return null
  const plans = withDefaultNames(parsed, defaultPlanName).map(typedPlan)
  if (!plans.every((p) => p !== null)) return null
  return { plans, activePlanId: raw.activePlanId }
}

export function parseWorkoutPlans(raw: unknown): StoredRead<WorkoutPlanState> {
  if (!isRecord(raw)) return refusedBy(STORED_RULES.notDocument)
  const version = acceptedVersion(raw, PLAN_VERSIONS)
  if (version === undefined) return refusedBy(STORED_RULES.unknownVersion)
  const state = shapedPlans(raw, version)
  if (state === null) return refusedBy(STORED_RULES.shape)
  const rule = brokenPlanRule(state)
  return rule === null ? readOf(state) : refusedBy(rule)
}

const storedPlan = ({ earlyLight, ...plan }: WorkoutPlan) => (earlyLight.length > 0 ? { ...plan, earlyLight } : plan)

export const plansToDoc = ({ plans, activePlanId }: WorkoutPlanState) => ({ plans: plans.map(storedPlan), activePlanId })
