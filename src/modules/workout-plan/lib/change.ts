import { withoutExercise } from '../../../domain/cardioRows.ts'
import { mint } from '../../../domain/brands.ts'
import { hasId, isExerciseId } from '../../../domain/ids.ts'
import { defaultBlockName, resolveExercise, trimmedName } from '../../../domain/names.ts'
import { DEFAULT_SETS, forSplit, mapDays, ROLE_REPS, ROLE_WEEKS, withPlan } from '../../../domain/splits.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId, WorkoutPlanId } from '../../../domain/types.ts'
import { isBlockWeeks, isCardioMinutes, isRepRange, isRunWeeks, isSetCount } from '../../../domain/workouts.ts'
import type { BlockOf, Exercise, ExerciseRun, PlannedExercise, PlanOf, Split, WorkoutDay, WorkoutPlan, WorkoutPlanState } from '../../../domain/workouts.ts'
import { addCardio, removeCardio, setCardioMinutes } from './cardio.ts'
import { mapBlocks } from './blocks.ts'
import { startingRole } from './role.ts'
import { syncRuns } from './runs.ts'
import { blockDayId, templateBlock } from './template.ts'

export interface DayAddress {
  readonly planId: WorkoutPlanId
  readonly blockId: WorkoutBlockId
  readonly dayId: WorkoutDayId
}

export type PlanChange =
  | { type: 'createPlan'; planId: WorkoutPlanId; blockId: WorkoutBlockId; name: string; split: Split; today: IsoDate }
  | { type: 'renamePlan'; planId: WorkoutPlanId; name: string }
  | { type: 'deletePlan'; planId: WorkoutPlanId }
  | { type: 'activatePlan'; planId: WorkoutPlanId }
  | { type: 'addBlock'; planId: WorkoutPlanId; blockId: WorkoutBlockId; copyOf: WorkoutBlockId }
  | { type: 'renameBlock'; planId: WorkoutPlanId; blockId: WorkoutBlockId; name: string }
  | { type: 'setBlockWeeks'; planId: WorkoutPlanId; blockId: WorkoutBlockId; weeks: number }
  | { type: 'setBlockLight'; planId: WorkoutPlanId; blockId: WorkoutBlockId; light: boolean }
  | { type: 'removeBlock'; planId: WorkoutPlanId; blockId: WorkoutBlockId }
  | { type: 'setCycleStart'; planId: WorkoutPlanId; blockId: WorkoutBlockId; since: IsoDate }
  | { type: 'addPlannedExercise'; planId: WorkoutPlanId; blockId: WorkoutBlockId; dayId: WorkoutDayId; name: string; newExerciseId: ExerciseId; today: IsoDate }
  | { type: 'swapPlannedExercise'; planId: WorkoutPlanId; blockId: WorkoutBlockId; dayId: WorkoutDayId; exerciseId: ExerciseId; name: string; newExerciseId: ExerciseId; today: IsoDate }
  | { type: 'setPlannedExercise'; planId: WorkoutPlanId; blockId: WorkoutBlockId; dayId: WorkoutDayId; planned: PlannedExercise }
  | { type: 'setExerciseRunWeeks'; planId: WorkoutPlanId; blockId: WorkoutBlockId; exerciseId: ExerciseId; weeks: number | null }
  | { type: 'swapExerciseRun'; planId: WorkoutPlanId; blockId: WorkoutBlockId; exerciseId: ExerciseId; name: string; newExerciseId: ExerciseId; today: IsoDate }
  | { type: 'removePlannedExercise'; planId: WorkoutPlanId; blockId: WorkoutBlockId; dayId: WorkoutDayId; exerciseId: ExerciseId }
  | ({ type: 'addPlannedCardio' } & DayAddress)
  | ({ type: 'setPlannedCardio'; minutes: number } & DayAddress)
  | ({ type: 'removePlannedCardio' } & DayAddress)

export interface PlansChanged {
  readonly plans: WorkoutPlanState
  readonly exercises: readonly Exercise[]
}

interface Plans extends WorkoutPlanState {
  readonly exercises: readonly Exercise[]
}

function nextBlockName(blocks: readonly { name: string }[]): string {
  const taken = new Set(blocks.map((b) => b.name))
  for (let i = blocks.length; ; i++) {
    const name = defaultBlockName(i)
    if (!taken.has(name)) return name
  }
}

type PlanFn = <S extends Split>(plan: PlanOf<S>) => PlanOf<S>
type BlockFn = <S extends Split>(block: BlockOf<S>) => BlockOf<S>

const addBlock =
  (blockId: WorkoutBlockId, copyOf: WorkoutBlockId): PlanFn =>
  (plan) => {
    const source = plan.blocks.find((b) => b.id === copyOf)
    if (!source) return plan
    const block = { ...source, id: blockId, name: nextBlockName(plan.blocks), days: mapDays(source, (d, i) => ({ ...d, id: blockDayId(blockId, i) })) }
    return { ...plan, blocks: [...plan.blocks, block] }
  }

const removeBlock =
  (blockId: WorkoutBlockId): PlanFn =>
  (plan) => {
    const [first, ...rest] = plan.blocks.filter((b) => b.id !== blockId)
    if (!first || rest.length + 1 === plan.blocks.length) return plan
    const start = plan.start?.blockId === blockId ? { ...plan.start, blockId: first.id } : plan.start
    return { ...plan, blocks: [first, ...rest], start }
  }

function newPlan(change: Extract<PlanChange, { type: 'createPlan' }>, name: string, exercises: readonly Exercise[]): { plan: WorkoutPlan; exercises: readonly Exercise[] } | null {
  const { planId, blockId } = change
  const exerciseId = (catalogId: string) => mint(`${blockId}-${catalogId}`, isExerciseId)
  const make = <S extends Split>(split: S): { plan: PlanOf<S>; exercises: readonly Exercise[] } | null => {
    const made = templateBlock(split, blockId, nextBlockName([]), change.today, exercises, exerciseId)
    return made && { plan: { id: planId, name, split, blocks: [made.block], start: null }, exercises: made.exercises }
  }
  return forSplit(change.split, make)
}

const blockTaken = (state: Plans, blockId: WorkoutBlockId) => state.plans.some((p) => hasId(p.blocks, blockId))

function updatePlan(state: Plans, planId: WorkoutPlanId, fn: PlanFn): Plans {
  return { ...state, plans: state.plans.map((p) => (p.id === planId ? withPlan(p, fn) : p)) }
}

function updateBlock(state: Plans, planId: WorkoutPlanId, blockId: WorkoutBlockId, fn: BlockFn): Plans {
  return updatePlan(state, planId, (p) => ({ ...p, blocks: mapBlocks(p.blocks, (b) => (b.id === blockId ? fn(b) : b)) }))
}

type DayFn = (day: WorkoutDay) => WorkoutDay
type FreshRuns = (runs: readonly ExerciseRun[]) => readonly ExerciseRun[]

function updateBlockDays(state: Plans, planId: WorkoutPlanId, blockId: WorkoutBlockId, fn: DayFn, fresh: FreshRuns): Plans {
  return updateBlock(state, planId, blockId, (b) => syncRuns({ ...b, days: mapDays(b, fn) }, fresh(b.runs)))
}

const onDay =
  (dayId: WorkoutDayId, fn: DayFn): DayFn =>
  (d) =>
    d.id === dayId ? fn(d) : d

const updateDay = (state: Plans, { planId, blockId, dayId }: DayAddress, fn: DayFn): Plans =>
  updateBlock(state, planId, blockId, (b) => ({ ...b, days: mapDays(b, onDay(dayId, fn)) }))

const swapIn = (exerciseId: ExerciseId, newId: ExerciseId): DayFn => (day) =>
  day.exercises.some((p) => p.exerciseId === newId) ? day : { ...day, exercises: day.exercises.map((p) => (p.exerciseId === exerciseId ? { ...p, exerciseId: newId } : p)) }

const replaceIn = (exerciseId: ExerciseId, newId: ExerciseId): DayFn => (day) =>
  day.exercises.some((p) => p.exerciseId === newId) ? withoutExercise(day, exerciseId) : swapIn(exerciseId, newId)(day)

const swappedRun =
  (exerciseId: ExerciseId, newId: ExerciseId, today: IsoDate): FreshRuns =>
  (runs) => [{ exerciseId: newId, weeks: runs.find((r) => r.exerciseId === exerciseId)?.weeks ?? null, since: today }]

const noFreshRuns: FreshRuns = () => []

const plannedFits = (p: PlannedExercise): boolean => isSetCount(p.sets) && isRepRange(p.reps)

function applyChange(state: Plans, change: PlanChange): Plans {
  switch (change.type) {
    case 'createPlan': {
      const name = trimmedName(change.name)
      if (name === null || hasId(state.plans, change.planId) || blockTaken(state, change.blockId)) return state
      const made = newPlan(change, name, state.exercises)
      return made ? { ...state, exercises: made.exercises, plans: [...state.plans, made.plan], activePlanId: change.planId } : state
    }
    case 'renamePlan': {
      const name = trimmedName(change.name)
      return name === null ? state : updatePlan(state, change.planId, (p) => ({ ...p, name }))
    }
    case 'deletePlan': {
      const plans = state.plans.filter((p) => p.id !== change.planId)
      const activePlanId = state.activePlanId === change.planId ? (plans[0]?.id ?? null) : state.activePlanId
      return { ...state, plans, activePlanId }
    }
    case 'activatePlan':
      return state.plans.some((p) => p.id === change.planId) ? { ...state, activePlanId: change.planId } : state
    case 'addBlock':
      return blockTaken(state, change.blockId) ? state : updatePlan(state, change.planId, addBlock(change.blockId, change.copyOf))
    case 'renameBlock': {
      const name = trimmedName(change.name)
      return name === null ? state : updateBlock(state, change.planId, change.blockId, (b) => ({ ...b, name }))
    }
    case 'setBlockWeeks':
      if (!isBlockWeeks(change.weeks)) return state
      return updateBlock(state, change.planId, change.blockId, (b) => ({ ...b, weeks: change.weeks }))
    case 'setBlockLight':
      return updateBlock(state, change.planId, change.blockId, (b) => ({ ...b, light: change.light }))
    case 'removeBlock':
      return updatePlan(state, change.planId, removeBlock(change.blockId))
    case 'setCycleStart':
      return updatePlan(state, change.planId, (p) => (p.blocks.some((b) => b.id === change.blockId) ? { ...p, start: { blockId: change.blockId, since: change.since } } : p))
    case 'addPlannedExercise': {
      const resolved = resolveExercise(state.exercises, change.name, change.newExerciseId)
      if (!resolved) return state
      const role = startingRole(change.name)
      const planned: PlannedExercise = { exerciseId: resolved.id, role, sets: DEFAULT_SETS, reps: ROLE_REPS[role] }
      const add = onDay(change.dayId, (d) => (d.exercises.some((p) => p.exerciseId === resolved.id) ? d : { ...d, exercises: [...d.exercises, planned] }))
      return updateBlockDays({ ...state, exercises: resolved.exercises }, change.planId, change.blockId, add, () => [{ exerciseId: resolved.id, weeks: ROLE_WEEKS[role], since: change.today }])
    }
    case 'swapPlannedExercise': {
      const resolved = resolveExercise(state.exercises, change.name, change.newExerciseId)
      if (!resolved) return state
      const swap = onDay(change.dayId, swapIn(change.exerciseId, resolved.id))
      return updateBlockDays({ ...state, exercises: resolved.exercises }, change.planId, change.blockId, swap, swappedRun(change.exerciseId, resolved.id, change.today))
    }
    case 'swapExerciseRun': {
      const resolved = resolveExercise(state.exercises, change.name, change.newExerciseId)
      if (!resolved) return state
      return updateBlockDays({ ...state, exercises: resolved.exercises }, change.planId, change.blockId, replaceIn(change.exerciseId, resolved.id), swappedRun(change.exerciseId, resolved.id, change.today))
    }
    case 'setExerciseRunWeeks':
      if (!isRunWeeks(change.weeks)) return state
      return updateBlock(state, change.planId, change.blockId, (b) => ({ ...b, runs: b.runs.map((r) => (r.exerciseId === change.exerciseId ? { ...r, weeks: change.weeks } : r)) }))
    case 'setPlannedExercise':
      if (!plannedFits(change.planned)) return state
      return updateBlockDays(
        state,
        change.planId,
        change.blockId,
        onDay(change.dayId, (d) => ({ ...d, exercises: d.exercises.map((p) => (p.exerciseId === change.planned.exerciseId ? change.planned : p)) })),
        noFreshRuns,
      )
    case 'removePlannedExercise':
      return updateBlockDays(state, change.planId, change.blockId, onDay(change.dayId, (d) => withoutExercise(d, change.exerciseId)), noFreshRuns)
    case 'addPlannedCardio':
      return updateDay(state, change, addCardio)
    case 'setPlannedCardio':
      return isCardioMinutes(change.minutes) ? updateDay(state, change, setCardioMinutes(change.minutes)) : state
    case 'removePlannedCardio':
      return updateDay(state, change, removeCardio)
  }
}

export function changePlans(state: WorkoutPlanState, exercises: readonly Exercise[], change: PlanChange): PlansChanged {
  const before: Plans = { plans: state.plans, activePlanId: state.activePlanId, exercises }
  const after = applyChange(before, change)
  if (after === before) return { plans: state, exercises }
  return { plans: { plans: after.plans, activePlanId: after.activePlanId }, exercises: after.exercises }
}
