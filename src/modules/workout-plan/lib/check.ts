import { mondayOf } from '../../../domain/dates.ts'
import { blockExercises } from '../../../domain/exerciseRuns.ts'
import { trimmedName } from '../../../domain/names.ts'
import { hasSplitDays } from '../../../domain/splits.ts'
import { isBlockWeeks, isCardioMinutes, isLightEvery, isCardioPlace, isRepRange, isRunWeeks, isSetCount } from '../../../domain/workouts.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import type { BlockOf, Split, WorkoutDay, WorkoutPlan, WorkoutPlanState } from '../../../domain/workouts.ts'

export const PLAN_RULES = {
  planIds: 'plan ids are unique',
  blockIds: 'block ids are unique',
  dayIds: 'day ids are unique across every plan',
  aBlock: 'a plan has at least one block',
  splitDays: 'each block has its split’s days',
  runs: 'each block’s Exercise Runs match its Planned Exercises',
  onceInADay: 'an Exercise appears at most once in a day',
  supersets: 'a superset is two or more Exercises next to each other in its day, an Exercise is in at most one, and no Cardio sits inside one',
  sets: 'sets are whole, 1 to 9999',
  reps: 'a rep range is whole, 1 to 9999, its minimum not above its maximum',
  blockWeeks: 'block weeks are whole, 1 to 52',
  lightEvery: 'a block’s light weeks come every 1 to 52 weeks, or never',
  runWeeks: 'run weeks are whole, 1 to 52, or none',
  cardioMinutes: 'Cardio minutes are whole, 1 or more',
  cardioPlace: 'a planned Cardio sits among its day’s rows',
  names: 'names are not blank',
  activePlan: 'the active plan exists, or is none when there are no plans',
  cycleStart: 'a cycle start names a block of its plan',
  earlyLight: 'early light weeks start on a Monday, one each, and name some Exercises once each, or none for the whole week',
} as const

export type PlanRule = (typeof PLAN_RULES)[keyof typeof PLAN_RULES]

const isUnique = (ids: readonly string[]) => new Set(ids).size === ids.length

const isBlank = (name: string) => trimmedName(name) === null

const sameIds = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id) => b.includes(id))

function isSuperset(day: WorkoutDay, superset: readonly ExerciseId[]): boolean {
  const first = day.exercises.findIndex((p) => p.exerciseId === superset[0])
  const cardioInside = day.cardio !== undefined && day.cardio.at > first && day.cardio.at < first + superset.length
  return superset.length >= 2 && first !== -1 && superset.every((id, i) => day.exercises[first + i]?.exerciseId === id) && !cardioInside
}

function supersetsRule(day: WorkoutDay): PlanRule | null {
  const { supersets } = day
  if (supersets === undefined) return null
  const members = supersets.flat()
  return supersets.length > 0 && supersets.every((s) => isSuperset(day, s)) && isUnique(members) ? null : PLAN_RULES.supersets
}

function dayRule(day: WorkoutDay): PlanRule | null {
  if (isBlank(day.name)) return PLAN_RULES.names
  if (!isUnique(day.exercises.map((p) => p.exerciseId))) return PLAN_RULES.onceInADay
  for (const planned of day.exercises) {
    if (!isSetCount(planned.sets)) return PLAN_RULES.sets
    if (!isRepRange(planned.reps)) return PLAN_RULES.reps
  }
  const broken = supersetsRule(day)
  if (broken) return broken
  if (!day.cardio) return null
  if (!isCardioMinutes(day.cardio.minutes)) return PLAN_RULES.cardioMinutes
  return isCardioPlace(day.cardio.at, day.exercises.length) ? null : PLAN_RULES.cardioPlace
}

function blockRule<S extends Split>(split: S, block: BlockOf<S>): PlanRule | null {
  if (isBlank(block.name)) return PLAN_RULES.names
  if (!isBlockWeeks(block.weeks)) return PLAN_RULES.blockWeeks
  if (!isLightEvery(block.lightEvery)) return PLAN_RULES.lightEvery
  if (!hasSplitDays(split, block.days)) return PLAN_RULES.splitDays
  for (const day of block.days) {
    const broken = dayRule(day)
    if (broken) return broken
  }
  const runIds = block.runs.map((r) => r.exerciseId)
  if (!isUnique(runIds) || !sameIds(blockExercises(block), runIds)) return PLAN_RULES.runs
  return block.runs.every((r) => isRunWeeks(r.weeks)) ? null : PLAN_RULES.runWeeks
}

function earlyLightRule(plan: WorkoutPlan): PlanRule | null {
  const weeks = plan.earlyLight
  if (!isUnique(weeks.map((w) => w.from)) || weeks.some((w) => mondayOf(w.from) !== w.from)) return PLAN_RULES.earlyLight
  return weeks.every((w) => w.exerciseIds === null || (w.exerciseIds.length > 0 && isUnique(w.exerciseIds))) ? null : PLAN_RULES.earlyLight
}

function planRule(plan: WorkoutPlan): PlanRule | null {
  if (isBlank(plan.name)) return PLAN_RULES.names
  const blocks: readonly BlockOf<Split>[] = plan.blocks
  if (blocks.length === 0) return PLAN_RULES.aBlock
  for (const block of blocks) {
    const broken = blockRule(plan.split, block)
    if (broken) return broken
  }
  if (plan.start !== null && !blocks.some((b) => b.id === plan.start?.blockId)) return PLAN_RULES.cycleStart
  return earlyLightRule(plan)
}

export function brokenPlanRule({ plans, activePlanId }: WorkoutPlanState): PlanRule | null {
  if (!isUnique(plans.map((p) => p.id))) return PLAN_RULES.planIds
  if (!isUnique(plans.flatMap((p) => p.blocks.map((b) => b.id)))) return PLAN_RULES.blockIds
  if (!isUnique(plans.flatMap((p) => p.blocks.flatMap((b) => b.days.map((d) => d.id))))) return PLAN_RULES.dayIds
  if (plans.length > 0 ? !plans.some((p) => p.id === activePlanId) : activePlanId !== null) return PLAN_RULES.activePlan
  for (const plan of plans) {
    const broken = planRule(plan)
    if (broken) return broken
  }
  return null
}
