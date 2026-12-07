import type { Rating } from './rating.ts'
import { defaultBlockName, resolveExercise, trimmedName } from './names.ts'
import { hasId, isExerciseId } from './ids.ts'
import { mint } from './brands.ts'
import { editNote } from './notes.ts'
import { syncRuns } from './exerciseRuns.ts'
import { withoutExercise } from './cardioRows.ts'
import { addCardio, removeCardio, setCardioMinutes } from './plannedCardio.ts'
import { blockDayId, DEFAULT_SETS, forSplit, mapDays, ROLE_REPS, ROLE_WEEKS, templateBlock, withPlan } from './splits.ts'
import type { ExerciseId, IsoDate, LocalDateTime, WorkoutBlockId, WorkoutDayId, WorkoutPlanId, WorkoutSessionId } from './types.ts'
import { lastDoneSets, startSession } from './sessions.ts'
import { sessionCardioReducer } from './sessionCardio.ts'
import type { SessionCardioAction } from './sessionCardio.ts'
import type { ExerciseSuggestion } from './sessions.ts'
import { afterEffectFits, EMPTY_SET, findDay, isBlockWeeks, isCardioMinutes, isRepRange, isRunWeeks, isSetCount, isSetValues } from './workouts.ts'
import type { BlockOf, Exercise, ExerciseRun, LoggedSet, PendingSet, PlannedExercise, PlanOf, Role, SessionExercise, Split, WorkoutDay, WorkoutPlan, WorkoutSession, WorkoutState } from './workouts.ts'

export interface SetValues {
  readonly kg: number | null
  readonly reps: number | null
  readonly rir: number | null
}

export interface DayAddress {
  readonly planId: WorkoutPlanId
  readonly blockId: WorkoutBlockId
  readonly dayId: WorkoutDayId
}

export type WorkoutAction =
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
  | { type: 'startSession'; sessionId: WorkoutSessionId; date: IsoDate; dayId: WorkoutDayId | null; suggestions: readonly ExerciseSuggestion[] }
  | { type: 'addSessionExercise'; sessionId: WorkoutSessionId; name: string; newExerciseId: ExerciseId }
  | { type: 'removeSessionExercise'; sessionId: WorkoutSessionId; exerciseId: ExerciseId }
  | { type: 'addSet'; sessionId: WorkoutSessionId; exerciseId: ExerciseId }
  | { type: 'setSet'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; index: number; set: SetValues }
  | { type: 'setSetDone'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; index: number; done: boolean }
  | { type: 'removeSet'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; index: number }
  | { type: 'setExerciseNote'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; text: string; now: LocalDateTime }
  | { type: 'setSessionNote'; sessionId: WorkoutSessionId; text: string; now: LocalDateTime }
  | { type: 'setSessionFeel'; sessionId: WorkoutSessionId; feel: Rating | null }
  | { type: 'setAfterEffect'; sessionId: WorkoutSessionId; date: IsoDate; exerciseId: ExerciseId | null; text: string; now: LocalDateTime }
  | { type: 'deleteSession'; sessionId: WorkoutSessionId }
  | SessionCardioAction

function withOptional<T, K extends keyof T>(item: T, key: K, value: T[K] | undefined): T {
  if (value === item[key]) return item
  const next = { ...item }
  if (value === undefined) delete next[key]
  else next[key] = value
  return next
}

function editAfterEffect(session: WorkoutSession, date: IsoDate, exerciseId: ExerciseId | null, text: string, now: LocalDateTime): WorkoutSession {
  if (!afterEffectFits(session, date, exerciseId)) return session
  const after = session.after ?? []
  const i = after.findIndex((a) => a.date === date && a.exerciseId === exerciseId)
  const note = editNote(after[i]?.note, text, now)
  if (note === after[i]?.note) return session
  const rest = after.filter((_, j) => j !== i)
  const next = !note ? rest : i === -1 ? [...after, { date, exerciseId, note }] : after.map((a, j) => (j === i ? { ...a, note } : a))
  return withOptional(session, 'after', next.length > 0 ? next : undefined)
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

function newPlan(action: Extract<WorkoutAction, { type: 'createPlan' }>, name: string, exercises: readonly Exercise[]): { plan: WorkoutPlan; exercises: readonly Exercise[] } | null {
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

function updateSession(state: WorkoutState, sessionId: WorkoutSessionId, fn: (session: WorkoutSession) => WorkoutSession): WorkoutState {
  return { ...state, sessions: state.sessions.map((s) => (s.id === sessionId ? fn(s) : s)) }
}

function updateExercise(state: WorkoutState, sessionId: WorkoutSessionId, exerciseId: ExerciseId, fn: (exercise: SessionExercise) => SessionExercise): WorkoutState {
  return updateSession(state, sessionId, (s) => ({ ...s, exercises: s.exercises.map((e) => (e.exerciseId === exerciseId ? fn(e) : e)) }))
}

function updateSets(state: WorkoutState, sessionId: WorkoutSessionId, exerciseId: ExerciseId, fn: (sets: readonly LoggedSet[]) => readonly LoggedSet[]): WorkoutState {
  return updateExercise(state, sessionId, exerciseId, (e) => ({ ...e, sets: fn(e.sets) }))
}

function setValues(sets: readonly LoggedSet[], index: number, values: SetValues): readonly LoggedSet[] {
  const old = sets[index]
  if (!old) return sets
  const set: LoggedSet = old.done && values.reps !== null ? { ...values, done: true, reps: values.reps } : { ...values, done: false }
  const forward = values.rir !== null && values.rir !== old.rir ? sets.findIndex((s, i) => i > index && !s.done && s.rir === null) : -1
  return sets.map((s, i) => (i === index ? set : i === forward ? { ...s, rir: values.rir } : s))
}

function setDone(sets: readonly LoggedSet[], index: number, done: boolean): readonly LoggedSet[] {
  return sets.map((s, i): LoggedSet => {
    if (i !== index || s.done === done) return s
    if (!done) return { ...s, done: false }
    return s.reps === null ? s : { ...s, done: true, reps: s.reps }
  })
}

export function workoutReducer(state: WorkoutState, action: WorkoutAction): WorkoutState {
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
    case 'startSession':
      if (hasId(state.sessions, action.sessionId)) return state
      return { ...state, sessions: [...state.sessions, startSession(action.sessionId, action.date, action.dayId === null ? null : (findDay(state.plans, action.dayId) ?? null), action.suggestions)] }
    case 'addSessionExercise': {
      const resolved = resolveExercise(state.exercises, action.name, action.newExerciseId)
      if (!resolved) return state
      return updateSession({ ...state, exercises: resolved.exercises }, action.sessionId, (s) => {
        if (s.exercises.some((e) => e.exerciseId === resolved.id)) return s
        const last = lastDoneSets(state.sessions, resolved.id, s.date)?.sets
        const sets = last?.map((d): PendingSet => ({ done: false, kg: d.kg, reps: d.reps, rir: null })) ?? [EMPTY_SET]
        return { ...s, exercises: [...s.exercises, { exerciseId: resolved.id, sets }] }
      })
    }
    case 'removeSessionExercise':
      return updateSession(state, action.sessionId, (s) => {
        const after = s.after?.filter((a) => a.exerciseId !== action.exerciseId)
        return withOptional(withoutExercise(s, action.exerciseId), 'after', after?.length ? after : undefined)
      })
    case 'addSet':
      return updateSets(state, action.sessionId, action.exerciseId, (sets) => {
        const last = sets[sets.length - 1]
        return [...sets, last ? { ...last, done: false } : EMPTY_SET]
      })
    case 'setSet':
      if (!isSetValues(action.set)) return state
      return updateSets(state, action.sessionId, action.exerciseId, (sets) => setValues(sets, action.index, action.set))
    case 'setSetDone':
      return updateSets(state, action.sessionId, action.exerciseId, (sets) => setDone(sets, action.index, action.done))
    case 'removeSet':
      return updateSets(state, action.sessionId, action.exerciseId, (sets) => sets.filter((_, i) => i !== action.index))
    case 'setExerciseNote':
      return updateExercise(state, action.sessionId, action.exerciseId, (e) => withOptional(e, 'note', editNote(e.note, action.text, action.now)))
    case 'setSessionNote':
      return updateSession(state, action.sessionId, (s) => withOptional(s, 'note', editNote(s.note, action.text, action.now)))
    case 'setSessionFeel':
      return updateSession(state, action.sessionId, (s) => withOptional(s, 'feel', action.feel ?? undefined))
    case 'setAfterEffect':
      return updateSession(state, action.sessionId, (s) => editAfterEffect(s, action.date, action.exerciseId, action.text, action.now))
    case 'deleteSession':
      return { ...state, sessions: state.sessions.filter((s) => s.id !== action.sessionId) }
    case 'addSessionCardio':
    case 'setSessionCardio':
    case 'setSessionCardioDone':
    case 'removeSessionCardio':
      return updateSession(state, action.sessionId, (s) => sessionCardioReducer(s, action))
  }
}
