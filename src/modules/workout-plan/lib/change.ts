import { mint } from '../../../domain/brands.ts'
import { blockExercises } from '../../../domain/exerciseRuns.ts'
import { isExerciseId } from '../../../domain/ids.ts'
import { defaultBlockName, resolveExercise } from '../../../domain/names.ts'
import { DEFAULT_SETS, forSplit, mapDays, ROLE_REPS, ROLE_WEEKS, withPlan } from '../../../domain/splits.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId, WorkoutPlanId } from '../../../domain/types.ts'
import type { BlockOf, EarlyLightWeek, Exercise, ExerciseRun, PlannedExercise, PlanOf, Split, WorkoutDay, WorkoutPlan, WorkoutPlanState } from '../../../domain/workouts.ts'
import { mapSame } from '../../../domain/mapSame.ts'
import { addCardio, removeCardio, setCardioMinutes } from './cardio.ts'
import { mapBlocks } from './blocks.ts'
import { brokenPlanRule, PLAN_RULES } from './check.ts'
import type { PlanRule } from './check.ts'
import { startingRole } from './role.ts'
import { joinedWithNext, leftSuperset, swappedInSupersets, withoutPlanned } from './superset.ts'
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
  | { type: 'setBlockLightEvery'; planId: WorkoutPlanId; blockId: WorkoutBlockId; lightEvery: number | null }
  | { type: 'removeBlock'; planId: WorkoutPlanId; blockId: WorkoutBlockId }
  | { type: 'setCycleStart'; planId: WorkoutPlanId; blockId: WorkoutBlockId; since: IsoDate }
  | { type: 'startEarlyLightWeek'; planId: WorkoutPlanId; from: IsoDate; exerciseIds: readonly ExerciseId[] | null }
  | { type: 'cancelEarlyLightWeek'; planId: WorkoutPlanId; from: IsoDate }
  | ({ type: 'addPlannedExercise'; name: string; newExerciseId: ExerciseId; today: IsoDate } & DayAddress)
  | ({ type: 'swapPlannedExercise'; exerciseId: ExerciseId; name: string; newExerciseId: ExerciseId; today: IsoDate } & DayAddress)
  | ({ type: 'setPlannedExercise'; planned: PlannedExercise } & DayAddress)
  | { type: 'setExerciseRunWeeks'; planId: WorkoutPlanId; blockId: WorkoutBlockId; exerciseId: ExerciseId; weeks: number | null }
  | { type: 'keepExerciseRun'; planId: WorkoutPlanId; blockId: WorkoutBlockId; exerciseId: ExerciseId; today: IsoDate }
  | { type: 'swapExerciseRun'; planId: WorkoutPlanId; blockId: WorkoutBlockId; exerciseId: ExerciseId; name: string; newExerciseId: ExerciseId; today: IsoDate }
  | ({ type: 'removePlannedExercise'; exerciseId: ExerciseId } & DayAddress)
  | ({ type: 'joinPlannedSuperset'; exerciseId: ExerciseId } & DayAddress)
  | ({ type: 'leavePlannedSuperset'; exerciseId: ExerciseId } & DayAddress)
  | ({ type: 'addPlannedCardio' } & DayAddress)
  | ({ type: 'setPlannedCardio'; minutes: number } & DayAddress)
  | ({ type: 'removePlannedCardio' } & DayAddress)

const EXERCISE_ID_TAKEN = 'a new Exercise id is not taken'

type RefusalRule = PlanRule | typeof EXERCISE_ID_TAKEN

interface PlanRefusal {
  readonly change: PlanChange['type']
  readonly rule: RefusalRule
}

export interface PlansAndExercises extends WorkoutPlanState {
  readonly exercises: readonly Exercise[]
}

type PlansChanged =
  | { readonly kind: 'accepted'; readonly state: PlansAndExercises }
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'refused'; readonly reason: PlanRefusal }

type Applied = { readonly kind: 'applied'; readonly state: PlansAndExercises } | { readonly kind: 'refused'; readonly rule: RefusalRule }

const applied = (state: PlansAndExercises): Applied => ({ kind: 'applied', state })

const refusedBy = (rule: RefusalRule): Applied => ({ kind: 'refused', rule })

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

const sameIds = (a: readonly ExerciseId[] | null, b: readonly ExerciseId[] | null): boolean => (a === null || b === null ? a === b : a.length === b.length && a.every((id, i) => id === b[i]))

const withEarlyLight =
  (weeks: readonly EarlyLightWeek[]): PlanFn =>
  (plan) => {
    return { ...plan, earlyLight: weeks }
  }

const startingEarlyLight =
  (week: EarlyLightWeek): PlanFn =>
  (plan) => {
    const weeks = plan.earlyLight
    if (weeks.some((w) => w.from === week.from && sameIds(w.exerciseIds, week.exerciseIds))) return plan
    return withEarlyLight([...weeks.filter((w) => w.from !== week.from), week].sort((a, b) => a.from.localeCompare(b.from)))(plan)
  }

const cancellingEarlyLight =
  (from: IsoDate): PlanFn =>
  (plan) => {
    const weeks = plan.earlyLight
    return weeks.some((w) => w.from === from) ? withEarlyLight(weeks.filter((w) => w.from !== from))(plan) : plan
  }

const swappedInEarlyLight =
  (blockId: WorkoutBlockId, exerciseId: ExerciseId): ((newId: ExerciseId) => PlanFn) =>
  (newId) =>
  (plan) => {
    const weeks = plan.earlyLight
    const named = (w: EarlyLightWeek) => w.exerciseIds?.includes(exerciseId) === true
    if (!weeks.some(named) || plan.blocks.some((b) => b.id === blockId && blockExercises(b).includes(exerciseId))) return plan
    const mapped = weeks.map((w) => (named(w) && w.exerciseIds ? { ...w, exerciseIds: [...new Set(w.exerciseIds.map((id) => (id === exerciseId ? newId : id)))] } : w))
    return withEarlyLight(mapped)(plan)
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
    return made && { plan: { id: planId, name, split, blocks: [made.block], start: { blockId, since: change.today }, earlyLight: [] }, exercises: made.exercises }
  }
  return forSplit(change.split, make)
}

function updatePlan(state: PlansAndExercises, planId: WorkoutPlanId, fn: PlanFn): PlansAndExercises {
  const plans = mapSame(state.plans, (p) => (p.id === planId ? withPlan(p, fn) : p))
  return plans === state.plans ? state : { ...state, plans }
}

function updateBlock(state: PlansAndExercises, planId: WorkoutPlanId, blockId: WorkoutBlockId, fn: BlockFn): PlansAndExercises {
  return updatePlan(state, planId, (p) => {
    const blocks = mapBlocks(p.blocks, (b) => (b.id === blockId ? fn(b) : b))
    return blocks === p.blocks ? p : { ...p, blocks }
  })
}

type DayFn = (day: WorkoutDay) => WorkoutDay
type FreshRuns = (runs: readonly ExerciseRun[]) => readonly ExerciseRun[]

function withDays<S extends Split>(block: BlockOf<S>, fn: DayFn): BlockOf<S> {
  const days = mapDays(block, fn)
  return days === block.days ? block : { ...block, days }
}

function updateBlockDays(state: PlansAndExercises, planId: WorkoutPlanId, blockId: WorkoutBlockId, fn: DayFn, fresh: FreshRuns): PlansAndExercises {
  return updateBlock(state, planId, blockId, (b) => syncRuns(withDays(b, fn), fresh(b.runs)))
}

const onDay =
  (dayId: WorkoutDayId, fn: DayFn): DayFn =>
  (d) =>
    d.id === dayId ? fn(d) : d

const updateDay = (state: PlansAndExercises, { planId, blockId, dayId }: DayAddress, fn: DayFn): PlansAndExercises =>
  updateBlock(state, planId, blockId, (b) => withDays(b, onDay(dayId, fn)))

interface ExerciseIn {
  readonly planId: WorkoutPlanId
  readonly blockId: WorkoutBlockId
  readonly name: string
  readonly newExerciseId: ExerciseId
}

const keepPlan = (): PlanFn => (plan) => plan

function bringIn(state: PlansAndExercises, change: ExerciseIn, days: (id: ExerciseId) => DayFn, fresh: (id: ExerciseId) => FreshRuns, plan: (id: ExerciseId) => PlanFn): Applied {
  const resolved = resolveExercise(state.exercises, change.name, change.newExerciseId)
  switch (resolved.kind) {
    case 'blank':
      return refusedBy(PLAN_RULES.names)
    case 'idTaken':
      return refusedBy(EXERCISE_ID_TAKEN)
    case 'resolved':
      return applied(updatePlan(updateBlockDays({ ...state, exercises: resolved.exercises }, change.planId, change.blockId, days(resolved.id), fresh(resolved.id)), change.planId, plan(resolved.id)))
  }
}

const swapIn =
  (exerciseId: ExerciseId, newId: ExerciseId): DayFn =>
  (day) => {
    const exercises = mapSame(day.exercises, (p) => (p.exerciseId === exerciseId && p.exerciseId !== newId ? { ...p, exerciseId: newId } : p))
    return exercises === day.exercises ? day : swappedInSupersets(exerciseId, newId)({ ...day, exercises })
  }

const samePlanned = (a: PlannedExercise, b: PlannedExercise): boolean => a.exerciseId === b.exerciseId && a.role === b.role && a.sets === b.sets && a.reps.min === b.reps.min && a.reps.max === b.reps.max

const settingPlanned =
  (planned: PlannedExercise): DayFn =>
  (day) => {
    const exercises = mapSame(day.exercises, (p) => (p.exerciseId === planned.exerciseId && !samePlanned(p, planned) ? planned : p))
    return exercises === day.exercises ? day : { ...day, exercises }
  }

const settingRun =
  (exerciseId: ExerciseId, fn: (run: ExerciseRun) => ExerciseRun) =>
  <S extends Split>(block: BlockOf<S>): BlockOf<S> => {
    const runs = mapSame(block.runs, (r) => (r.exerciseId === exerciseId ? fn(r) : r))
    return runs === block.runs ? block : { ...block, runs }
  }

const replaceIn = (exerciseId: ExerciseId, newId: ExerciseId): DayFn => (day) =>
  day.exercises.some((p) => p.exerciseId === newId) ? withoutPlanned(day, exerciseId) : swapIn(exerciseId, newId)(day)

const swappedRun =
  (exerciseId: ExerciseId, today: IsoDate) =>
  (newId: ExerciseId): FreshRuns =>
  (runs) => [{ exerciseId: newId, weeks: runs.find((r) => r.exerciseId === exerciseId)?.weeks ?? null, since: today }]

const noFreshRuns: FreshRuns = () => []

const onlyBlock = (state: PlansAndExercises, planId: WorkoutPlanId, blockId: WorkoutBlockId): boolean => {
  const blocks = state.plans.find((p) => p.id === planId)?.blocks
  return blocks?.length === 1 && blocks[0].id === blockId
}

function plannedFor(name: string, exerciseId: ExerciseId): PlannedExercise {
  const role = startingRole(name)
  return { exerciseId, role, sets: DEFAULT_SETS, reps: ROLE_REPS[role] }
}

function applyChange(state: PlansAndExercises, change: PlanChange): Applied {
  switch (change.type) {
    case 'createPlan': {
      const made = newPlan(change, change.name.trim(), state.exercises)
      return made ? applied({ ...state, exercises: made.exercises, plans: [...state.plans, made.plan], activePlanId: change.planId }) : refusedBy(EXERCISE_ID_TAKEN)
    }
    case 'renamePlan': {
      const name = change.name.trim()
      return applied(updatePlan(state, change.planId, (p) => (p.name === name ? p : { ...p, name })))
    }
    case 'deletePlan': {
      const plans = state.plans.filter((p) => p.id !== change.planId)
      const activePlanId = state.activePlanId === change.planId ? (plans[0]?.id ?? null) : state.activePlanId
      return applied({ ...state, plans, activePlanId })
    }
    case 'activatePlan':
      return applied(state.activePlanId === change.planId ? state : { ...state, activePlanId: change.planId })
    case 'addBlock':
      return applied(updatePlan(state, change.planId, addBlock(change.blockId, change.copyOf)))
    case 'renameBlock': {
      const name = change.name.trim()
      return applied(updateBlock(state, change.planId, change.blockId, (b) => (b.name === name ? b : { ...b, name })))
    }
    case 'setBlockWeeks':
      return applied(updateBlock(state, change.planId, change.blockId, (b) => (b.weeks === change.weeks ? b : { ...b, weeks: change.weeks })))
    case 'setBlockLightEvery':
      return applied(updateBlock(state, change.planId, change.blockId, (b) => (b.lightEvery === change.lightEvery ? b : { ...b, lightEvery: change.lightEvery })))
    case 'removeBlock':
      if (onlyBlock(state, change.planId, change.blockId)) return refusedBy(PLAN_RULES.aBlock)
      return applied(updatePlan(state, change.planId, removeBlock(change.blockId)))
    case 'setCycleStart':
      return applied(updatePlan(state, change.planId, (p) => (p.start?.blockId === change.blockId && p.start.since === change.since ? p : { ...p, start: { blockId: change.blockId, since: change.since } })))
    case 'startEarlyLightWeek':
      return applied(updatePlan(state, change.planId, startingEarlyLight({ from: change.from, exerciseIds: change.exerciseIds })))
    case 'cancelEarlyLightWeek':
      return applied(updatePlan(state, change.planId, cancellingEarlyLight(change.from)))
    case 'addPlannedExercise':
      return bringIn(
        state,
        change,
        (id) => onDay(change.dayId, (d) => ({ ...d, exercises: [...d.exercises, plannedFor(change.name, id)] })),
        (id) => () => [{ exerciseId: id, weeks: ROLE_WEEKS[startingRole(change.name)], since: change.today }],
        keepPlan,
      )
    case 'swapPlannedExercise':
      return bringIn(state, change, (id) => onDay(change.dayId, swapIn(change.exerciseId, id)), swappedRun(change.exerciseId, change.today), swappedInEarlyLight(change.blockId, change.exerciseId))
    case 'swapExerciseRun':
      return bringIn(state, change, (id) => replaceIn(change.exerciseId, id), swappedRun(change.exerciseId, change.today), swappedInEarlyLight(change.blockId, change.exerciseId))
    case 'setExerciseRunWeeks':
      return applied(updateBlock(state, change.planId, change.blockId, settingRun(change.exerciseId, (r) => (r.weeks === change.weeks ? r : { ...r, weeks: change.weeks }))))
    case 'keepExerciseRun':
      return applied(updateBlock(state, change.planId, change.blockId, settingRun(change.exerciseId, (r) => (r.kept === change.today ? r : { ...r, kept: change.today }))))
    case 'setPlannedExercise':
      return applied(updateBlockDays(state, change.planId, change.blockId, onDay(change.dayId, settingPlanned(change.planned)), noFreshRuns))
    case 'removePlannedExercise':
      return applied(updateBlockDays(state, change.planId, change.blockId, onDay(change.dayId, (d) => withoutPlanned(d, change.exerciseId)), noFreshRuns))
    case 'joinPlannedSuperset':
      return applied(updateDay(state, change, joinedWithNext(change.exerciseId)))
    case 'leavePlannedSuperset':
      return applied(updateDay(state, change, leftSuperset(change.exerciseId)))
    case 'addPlannedCardio':
      return applied(updateDay(state, change, addCardio))
    case 'setPlannedCardio':
      return applied(updateDay(state, change, setCardioMinutes(change.minutes)))
    case 'removePlannedCardio':
      return applied(updateDay(state, change, removeCardio))
  }
}

export function changePlans(state: PlansAndExercises, change: PlanChange): PlansChanged {
  const after = applyChange(state, change)
  switch (after.kind) {
    case 'refused':
      return { kind: 'refused', reason: { change: change.type, rule: after.rule } }
    case 'applied': {
      const next = after.state
      if (next.plans === state.plans && next.activePlanId === state.activePlanId && next.exercises === state.exercises) return { kind: 'unchanged' }
      const rule = brokenPlanRule(next)
      return rule === null ? { kind: 'accepted', state: { plans: next.plans, activePlanId: next.activePlanId, exercises: next.exercises } } : { kind: 'refused', reason: { change: change.type, rule } }
    }
  }
}
