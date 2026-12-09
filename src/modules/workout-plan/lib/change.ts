import { withoutExercise } from '../../../domain/cardioRows.ts'
import { mint } from '../../../domain/brands.ts'
import { isExerciseId } from '../../../domain/ids.ts'
import { defaultBlockName, resolveExercise } from '../../../domain/names.ts'
import { DEFAULT_SETS, forSplit, mapDays, ROLE_REPS, ROLE_WEEKS, withPlan } from '../../../domain/splits.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId, WorkoutPlanId } from '../../../domain/types.ts'
import type { BlockOf, Exercise, ExerciseRun, PlannedExercise, PlanOf, Split, WorkoutDay, WorkoutPlan, WorkoutPlanState } from '../../../domain/workouts.ts'
import { addCardio, removeCardio, setCardioMinutes } from './cardio.ts'
import { mapBlocks } from './blocks.ts'
import { brokenPlanRule, PLAN_RULES } from './check.ts'
import type { PlanRule } from './check.ts'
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

const EXERCISE_ID_TAKEN = 'a new Exercise id is not taken'

interface PlanRefusal {
  readonly change: PlanChange['type']
  readonly rule: PlanRule | typeof EXERCISE_ID_TAKEN
}

export type PlansChanged =
  | { readonly kind: 'accepted'; readonly plans: WorkoutPlanState; readonly exercises: readonly Exercise[] }
  | { readonly kind: 'refused'; readonly plans: WorkoutPlanState; readonly exercises: readonly Exercise[]; readonly reason: PlanRefusal }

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

const swapIn = (exerciseId: ExerciseId, newId: ExerciseId): DayFn => (day) => ({ ...day, exercises: day.exercises.map((p) => (p.exerciseId === exerciseId ? { ...p, exerciseId: newId } : p)) })

const replaceIn = (exerciseId: ExerciseId, newId: ExerciseId): DayFn => (day) =>
  day.exercises.some((p) => p.exerciseId === newId) ? withoutExercise(day, exerciseId) : swapIn(exerciseId, newId)(day)

const swappedRun =
  (exerciseId: ExerciseId, newId: ExerciseId, today: IsoDate): FreshRuns =>
  (runs) => [{ exerciseId: newId, weeks: runs.find((r) => r.exerciseId === exerciseId)?.weeks ?? null, since: today }]

const noFreshRuns: FreshRuns = () => []

const onlyBlock = (state: Plans, planId: WorkoutPlanId, blockId: WorkoutBlockId): boolean => {
  const blocks = state.plans.find((p) => p.id === planId)?.blocks
  return blocks?.length === 1 && blocks[0].id === blockId
}

function applyChange(state: Plans, change: PlanChange): Plans | PlanRefusal['rule'] {
  switch (change.type) {
    case 'createPlan': {
      const made = newPlan(change, change.name.trim(), state.exercises)
      return made ? { ...state, exercises: made.exercises, plans: [...state.plans, made.plan], activePlanId: change.planId } : EXERCISE_ID_TAKEN
    }
    case 'renamePlan':
      return updatePlan(state, change.planId, (p) => ({ ...p, name: change.name.trim() }))
    case 'deletePlan': {
      const plans = state.plans.filter((p) => p.id !== change.planId)
      const activePlanId = state.activePlanId === change.planId ? (plans[0]?.id ?? null) : state.activePlanId
      return { ...state, plans, activePlanId }
    }
    case 'activatePlan':
      return { ...state, activePlanId: change.planId }
    case 'addBlock':
      return updatePlan(state, change.planId, addBlock(change.blockId, change.copyOf))
    case 'renameBlock':
      return updateBlock(state, change.planId, change.blockId, (b) => ({ ...b, name: change.name.trim() }))
    case 'setBlockWeeks':
      return updateBlock(state, change.planId, change.blockId, (b) => ({ ...b, weeks: change.weeks }))
    case 'setBlockLight':
      return updateBlock(state, change.planId, change.blockId, (b) => ({ ...b, light: change.light }))
    case 'removeBlock':
      if (onlyBlock(state, change.planId, change.blockId)) return PLAN_RULES.aBlock
      return updatePlan(state, change.planId, removeBlock(change.blockId))
    case 'setCycleStart':
      return updatePlan(state, change.planId, (p) => ({ ...p, start: { blockId: change.blockId, since: change.since } }))
    case 'addPlannedExercise': {
      const resolved = resolveExercise(state.exercises, change.name, change.newExerciseId)
      if (!resolved) return EXERCISE_ID_TAKEN
      const role = startingRole(change.name)
      const planned: PlannedExercise = { exerciseId: resolved.id, role, sets: DEFAULT_SETS, reps: ROLE_REPS[role] }
      const add = onDay(change.dayId, (d) => ({ ...d, exercises: [...d.exercises, planned] }))
      return updateBlockDays({ ...state, exercises: resolved.exercises }, change.planId, change.blockId, add, () => [{ exerciseId: resolved.id, weeks: ROLE_WEEKS[role], since: change.today }])
    }
    case 'swapPlannedExercise': {
      const resolved = resolveExercise(state.exercises, change.name, change.newExerciseId)
      if (!resolved) return EXERCISE_ID_TAKEN
      const swap = onDay(change.dayId, swapIn(change.exerciseId, resolved.id))
      return updateBlockDays({ ...state, exercises: resolved.exercises }, change.planId, change.blockId, swap, swappedRun(change.exerciseId, resolved.id, change.today))
    }
    case 'swapExerciseRun': {
      const resolved = resolveExercise(state.exercises, change.name, change.newExerciseId)
      if (!resolved) return EXERCISE_ID_TAKEN
      return updateBlockDays({ ...state, exercises: resolved.exercises }, change.planId, change.blockId, replaceIn(change.exerciseId, resolved.id), swappedRun(change.exerciseId, resolved.id, change.today))
    }
    case 'setExerciseRunWeeks':
      return updateBlock(state, change.planId, change.blockId, (b) => ({ ...b, runs: b.runs.map((r) => (r.exerciseId === change.exerciseId ? { ...r, weeks: change.weeks } : r)) }))
    case 'setPlannedExercise':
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
      return updateDay(state, change, setCardioMinutes(change.minutes))
    case 'removePlannedCardio':
      return updateDay(state, change, removeCardio)
  }
}

export function changePlans(state: WorkoutPlanState, exercises: readonly Exercise[], change: PlanChange): PlansChanged {
  const before: Plans = { plans: state.plans, activePlanId: state.activePlanId, exercises }
  const after = applyChange(before, change)
  if (after === before) return { kind: 'accepted', plans: state, exercises }
  const refused = (rule: PlanRefusal['rule']): PlansChanged => ({ kind: 'refused', plans: state, exercises, reason: { change: change.type, rule } })
  if (typeof after === 'string') return refused(after)
  const plans = { plans: after.plans, activePlanId: after.activePlanId }
  const rule = brokenPlanRule(plans)
  return rule === null ? { kind: 'accepted', plans, exercises: after.exercises } : refused(rule)
}
