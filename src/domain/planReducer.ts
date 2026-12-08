import { defaultBlockName, resolveExercise, trimmedName } from './names.ts'
import { hasId, isExerciseId } from './ids.ts'
import { mint } from './brands.ts'
import { syncRuns } from './exerciseRuns.ts'
import { withoutExercise } from './cardioRows.ts'
import { addCardio, removeCardio, setCardioMinutes } from './plannedCardio.ts'
import { blockDayId, DEFAULT_SETS, forSplit, mapDays, ROLE_REPS, ROLE_WEEKS, templateBlock, withPlan } from './splits.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId, WorkoutPlanId } from './types.ts'
import { isBlockWeeks, isCardioMinutes, isRepRange, isRunWeeks, isSetCount } from './workouts.ts'
import type { BlockOf, Exercise, ExerciseRun, PlannedExercise, PlanOf, Role, Split, WorkoutDay, WorkoutPlan, WorkoutState } from './workouts.ts'

export interface DayAddress {
  readonly planId: WorkoutPlanId
  readonly blockId: WorkoutBlockId
  readonly dayId: WorkoutDayId
}

export type PlanAction =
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
  | { type: 'addPlannedExercise'; planId: WorkoutPlanId; blockId: WorkoutBlockId; dayId: WorkoutDayId; name: string; role: Role; newExerciseId: ExerciseId; today: IsoDate }
  | { type: 'swapPlannedExercise'; planId: WorkoutPlanId; blockId: WorkoutBlockId; dayId: WorkoutDayId; exerciseId: ExerciseId; name: string; newExerciseId: ExerciseId; today: IsoDate }
  | { type: 'setPlannedExercise'; planId: WorkoutPlanId; blockId: WorkoutBlockId; dayId: WorkoutDayId; planned: PlannedExercise }
  | { type: 'setExerciseRunWeeks'; planId: WorkoutPlanId; blockId: WorkoutBlockId; exerciseId: ExerciseId; weeks: number | null }
  | { type: 'swapExerciseRun'; planId: WorkoutPlanId; blockId: WorkoutBlockId; exerciseId: ExerciseId; name: string; newExerciseId: ExerciseId; today: IsoDate }
  | { type: 'removePlannedExercise'; planId: WorkoutPlanId; blockId: WorkoutBlockId; dayId: WorkoutDayId; exerciseId: ExerciseId }
  | ({ type: 'addPlannedCardio' } & DayAddress)
  | ({ type: 'setPlannedCardio'; minutes: number } & DayAddress)
  | ({ type: 'removePlannedCardio' } & DayAddress)

function nextBlockName(blocks: readonly { name: string }[]): string {
  const taken = new Set(blocks.map((b) => b.name))
  for (let i = blocks.length; ; i++) {
    const name = defaultBlockName(i)
    if (!taken.has(name)) return name
  }
}

type PlanFn = <S extends Split>(plan: PlanOf<S>) => PlanOf<S>
type BlockFn = <S extends Split>(block: BlockOf<S>) => BlockOf<S>

const mapBlocks = <S extends Split>(blocks: PlanOf<S>['blocks'], fn: (block: BlockOf<S>) => BlockOf<S>): PlanOf<S>['blocks'] => {
  const [first, ...rest] = blocks
  return [fn(first), ...rest.map(fn)]
}

export const withIdsMapped = <T extends { readonly exerciseId: ExerciseId }>(rows: readonly T[], mapId: (id: ExerciseId) => ExerciseId): T[] => rows.map((r) => ({ ...r, exerciseId: mapId(r.exerciseId) }))

export const mapPlanExercises = (plan: WorkoutPlan, mapId: (id: ExerciseId) => ExerciseId): WorkoutPlan =>
  withPlan(plan, (p) => ({
    ...p,
    blocks: mapBlocks(p.blocks, (b) => ({ ...b, days: mapDays(b, (d) => ({ ...d, exercises: withIdsMapped(d.exercises, mapId) })), runs: withIdsMapped(b.runs, mapId) })),
  }))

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

function newPlan(action: Extract<PlanAction, { type: 'createPlan' }>, name: string, exercises: readonly Exercise[]): { plan: WorkoutPlan; exercises: readonly Exercise[] } | null {
  const { planId, blockId } = action
  const exerciseId = (catalogId: string) => mint(`${blockId}-${catalogId}`, isExerciseId)
  const make = <S extends Split>(split: S): { plan: PlanOf<S>; exercises: readonly Exercise[] } | null => {
    const made = templateBlock(split, blockId, nextBlockName([]), action.today, exercises, exerciseId)
    return made && { plan: { id: planId, name, split, blocks: [made.block], start: null }, exercises: made.exercises }
  }
  return forSplit(action.split, make)
}

const blockTaken = (state: WorkoutState, blockId: WorkoutBlockId) => state.plans.some((p) => hasId(p.blocks, blockId))

function updatePlan(state: WorkoutState, planId: WorkoutPlanId, fn: PlanFn): WorkoutState {
  return { ...state, plans: state.plans.map((p) => (p.id === planId ? withPlan(p, fn) : p)) }
}

function updateBlock(state: WorkoutState, planId: WorkoutPlanId, blockId: WorkoutBlockId, fn: BlockFn): WorkoutState {
  return updatePlan(state, planId, (p) => ({ ...p, blocks: mapBlocks(p.blocks, (b) => (b.id === blockId ? fn(b) : b)) }))
}

type DayFn = (day: WorkoutDay) => WorkoutDay
type FreshRuns = (runs: readonly ExerciseRun[]) => readonly ExerciseRun[]

function updateBlockDays(state: WorkoutState, planId: WorkoutPlanId, blockId: WorkoutBlockId, fn: DayFn, fresh: FreshRuns): WorkoutState {
  return updateBlock(state, planId, blockId, (b) => syncRuns({ ...b, days: mapDays(b, fn) }, fresh(b.runs)))
}

const onDay =
  (dayId: WorkoutDayId, fn: DayFn): DayFn =>
  (d) =>
    d.id === dayId ? fn(d) : d

const updateDay = (state: WorkoutState, { planId, blockId, dayId }: DayAddress, fn: DayFn): WorkoutState =>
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

export function planReducer(state: WorkoutState, action: PlanAction): WorkoutState {
  switch (action.type) {
    case 'createPlan': {
      const name = trimmedName(action.name)
      if (name === null || hasId(state.plans, action.planId) || blockTaken(state, action.blockId)) return state
      const made = newPlan(action, name, state.exercises)
      return made ? { ...state, exercises: made.exercises, plans: [...state.plans, made.plan], activePlanId: action.planId } : state
    }
    case 'renamePlan': {
      const name = trimmedName(action.name)
      return name === null ? state : updatePlan(state, action.planId, (p) => ({ ...p, name }))
    }
    case 'deletePlan': {
      const plans = state.plans.filter((p) => p.id !== action.planId)
      const activePlanId = state.activePlanId === action.planId ? (plans[0]?.id ?? null) : state.activePlanId
      return { ...state, plans, activePlanId }
    }
    case 'activatePlan':
      return state.plans.some((p) => p.id === action.planId) ? { ...state, activePlanId: action.planId } : state
    case 'addBlock':
      return blockTaken(state, action.blockId) ? state : updatePlan(state, action.planId, addBlock(action.blockId, action.copyOf))
    case 'renameBlock': {
      const name = trimmedName(action.name)
      return name === null ? state : updateBlock(state, action.planId, action.blockId, (b) => ({ ...b, name }))
    }
    case 'setBlockWeeks':
      if (!isBlockWeeks(action.weeks)) return state
      return updateBlock(state, action.planId, action.blockId, (b) => ({ ...b, weeks: action.weeks }))
    case 'setBlockLight':
      return updateBlock(state, action.planId, action.blockId, (b) => ({ ...b, light: action.light }))
    case 'removeBlock':
      return updatePlan(state, action.planId, removeBlock(action.blockId))
    case 'setCycleStart':
      return updatePlan(state, action.planId, (p) => (p.blocks.some((b) => b.id === action.blockId) ? { ...p, start: { blockId: action.blockId, since: action.since } } : p))
    case 'addPlannedExercise': {
      const resolved = resolveExercise(state.exercises, action.name, action.newExerciseId)
      if (!resolved) return state
      const planned: PlannedExercise = { exerciseId: resolved.id, role: action.role, sets: DEFAULT_SETS, reps: ROLE_REPS[action.role] }
      const add = onDay(action.dayId, (d) => (d.exercises.some((p) => p.exerciseId === resolved.id) ? d : { ...d, exercises: [...d.exercises, planned] }))
      return updateBlockDays({ ...state, exercises: resolved.exercises }, action.planId, action.blockId, add, () => [{ exerciseId: resolved.id, weeks: ROLE_WEEKS[action.role], since: action.today }])
    }
    case 'swapPlannedExercise': {
      const resolved = resolveExercise(state.exercises, action.name, action.newExerciseId)
      if (!resolved) return state
      const swap = onDay(action.dayId, swapIn(action.exerciseId, resolved.id))
      return updateBlockDays({ ...state, exercises: resolved.exercises }, action.planId, action.blockId, swap, swappedRun(action.exerciseId, resolved.id, action.today))
    }
    case 'swapExerciseRun': {
      const resolved = resolveExercise(state.exercises, action.name, action.newExerciseId)
      if (!resolved) return state
      return updateBlockDays({ ...state, exercises: resolved.exercises }, action.planId, action.blockId, replaceIn(action.exerciseId, resolved.id), swappedRun(action.exerciseId, resolved.id, action.today))
    }
    case 'setExerciseRunWeeks':
      if (!isRunWeeks(action.weeks)) return state
      return updateBlock(state, action.planId, action.blockId, (b) => ({ ...b, runs: b.runs.map((r) => (r.exerciseId === action.exerciseId ? { ...r, weeks: action.weeks } : r)) }))
    case 'setPlannedExercise':
      if (!plannedFits(action.planned)) return state
      return updateBlockDays(
        state,
        action.planId,
        action.blockId,
        onDay(action.dayId, (d) => ({ ...d, exercises: d.exercises.map((p) => (p.exerciseId === action.planned.exerciseId ? action.planned : p)) })),
        noFreshRuns,
      )
    case 'removePlannedExercise':
      return updateBlockDays(state, action.planId, action.blockId, onDay(action.dayId, (d) => withoutExercise(d, action.exerciseId)), noFreshRuns)
    case 'addPlannedCardio':
      return updateDay(state, action, addCardio)
    case 'setPlannedCardio':
      return isCardioMinutes(action.minutes) ? updateDay(state, action, setCardioMinutes(action.minutes)) : state
    case 'removePlannedCardio':
      return updateDay(state, action, removeCardio)
  }
}
