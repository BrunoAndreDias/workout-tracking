import { cardioRows } from '../../../domain/cardioRows.ts'
import { MUSCLE_GROUPS } from '../../../domain/anatomy.ts'
import { doneMuscleSets } from '../../../domain/muscles.ts'
import type { DayMuscle } from '../../../domain/muscles.ts'
import type { TimedNote } from '../../../domain/notes.ts'
import { countedCardioMinutes } from '../../../domain/sessionCardio.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { rangeText } from '../../../domain/numbers.ts'
import { doneSets, isPainful, loggedCounts, resolvedRir } from '../../../domain/workouts.ts'
import type { LoggedSet, PlannedAtStart, RirTarget, SessionExercise, WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'
import { aimedRir, rirInTarget } from '../../suggested-target/rirInTarget.ts'
import { readReason } from '../../suggested-target/reason.ts'
import { originOf, plannedOf } from './kept.ts'
import type { SessionOrigin } from './kept.ts'
import { canTickCardio, canTickSet } from './tick.ts'

const DIAL_RIRS = [0, 1, 2, 3, 4, 5] as const
const TOP_RIR = DIAL_RIRS[DIAL_RIRS.length - 1]
const START_WITH_NO_TARGET = 2

type RirFrom = 'own' | 'exercise' | 'none'

type SetRow = LoggedSet & { readonly canTick: boolean; readonly resolvedRir: number | null; readonly rirFrom: RirFrom }

interface DialRir {
  readonly rir: number
  readonly inTarget: boolean
}

/** The text under an Exercise: the app's reason when it changes something, above the quiet line. */
interface TargetLines {
  readonly change: string | null
  readonly quiet: string
}

export interface ExerciseRow {
  readonly exerciseId: ExerciseId
  readonly name: string
  readonly sets: readonly SetRow[]
  readonly done: number
  readonly complete: boolean
  readonly rir: number | null
  readonly rirTarget: RirTarget | null
  readonly dial: readonly DialRir[]
  readonly dialStart: number
  readonly pain: number | null
  readonly painful: boolean
  readonly planned: PlannedAtStart | null
  readonly target: TargetLines | null
  readonly note: TimedNote | undefined
  readonly afterEffects: number
}

export interface CardioRow {
  readonly done: boolean
  readonly minutes: number | null
  readonly canTick: boolean
}

export type CardRow = { readonly kind: 'exercise'; readonly exercise: ExerciseRow } | { readonly kind: 'cardio'; readonly cardio: CardioRow }

interface Tally {
  readonly done: number
  readonly total: number
  readonly cardioMinutes: number
  readonly muscles: readonly DayMuscle[]
}

interface SessionCard {
  readonly rows: readonly CardRow[]
  readonly tally: Tally
}

function setRow(set: LoggedSet, exercise: SessionExercise): SetRow {
  const rirFrom: RirFrom = set.rir !== null ? 'own' : exercise.rir !== undefined ? 'exercise' : 'none'
  return { ...set, canTick: canTickSet(set), resolvedRir: resolvedRir(set, exercise), rirFrom }
}

function targetLines(saved: string | undefined, planned: PlannedAtStart | null, rirTarget: RirTarget | null): TargetLines | null {
  const { change, last } = saved === undefined ? { change: null, last: null } : readReason(saved)
  const quiet = [last, planned && `alvo ${rangeText(planned.reps)}`, rirTarget && `RIR ${rangeText(rirTarget)}`].filter((part) => part !== null && part !== '')
  if (change === null && quiet.length === 0) return null
  return { change, quiet: quiet.join(' · ') }
}

function exerciseRow(origin: SessionOrigin, exercise: SessionExercise, light: boolean, afterEffects: number, nameOf: (id: ExerciseId) => string): ExerciseRow {
  const { exerciseId, sets } = exercise
  const done = doneSets(exercise)
  const planned = plannedOf(origin, exercise)
  const rirTarget = aimedRir(exercise.target, planned?.role ?? null, light)
  return {
    exerciseId,
    name: nameOf(exerciseId),
    sets: sets.map((s) => setRow(s, exercise)),
    done,
    complete: sets.length > 0 && done === sets.length,
    rir: exercise.rir ?? null,
    rirTarget,
    dial: DIAL_RIRS.map((rir) => ({ rir, inTarget: rirTarget !== null && rirInTarget(rir, rirTarget) })),
    dialStart: rirTarget === null ? START_WITH_NO_TARGET : Math.min(rirTarget.max, TOP_RIR),
    pain: exercise.pain ?? null,
    painful: isPainful(exercise.pain),
    planned,
    target: targetLines(exercise.reason, planned, rirTarget),
    note: exercise.note,
    afterEffects,
  }
}

function tally(session: WorkoutSession, nameOf: (id: ExerciseId) => string): Tally {
  const trained = doneMuscleSets([session], nameOf).muscles
  return {
    done: loggedCounts(session).sets,
    total: session.exercises.reduce((n, e) => n + e.sets.length, 0),
    cardioMinutes: countedCardioMinutes(session),
    muscles: MUSCLE_GROUPS.flatMap((muscle) => {
      const sets = trained.get(muscle) ?? 0
      return sets > 0 ? [{ muscle, sets }] : []
    }),
  }
}

export function describeSession(session: WorkoutSession, plans: readonly WorkoutPlan[], light: boolean, nameOf: (id: ExerciseId) => string): SessionCard {
  const origin = originOf(session, plans)
  const rows = cardioRows(session.exercises, session.cardio).map((row): CardRow => {
    if (row.kind === 'cardio') return { kind: 'cardio', cardio: { done: row.cardio.done, minutes: row.cardio.minutes, canTick: canTickCardio(row.cardio) } }
    const { exercise } = row
    return { kind: 'exercise', exercise: exerciseRow(origin, exercise, light, session.after?.filter((a) => a.exerciseId === exercise.exerciseId).length ?? 0, nameOf) }
  })
  return { rows, tally: tally(session, nameOf) }
}

export type ExerciseFold = 'inProgress' | 'justFinished' | 'folded' | 'heldOpen'

type OpenMark = 'justFinished' | 'heldOpen'

export type CardFolds = ReadonlyMap<ExerciseId, OpenMark>

export type FoldEvent =
  | { readonly type: 'tick'; readonly lift: ExerciseRow; readonly index: number }
  | { readonly type: 'reopen'; readonly exerciseId: ExerciseId }
  | { readonly type: 'close'; readonly exerciseId: ExerciseId }

export const NO_FOLDS: CardFolds = new Map()

export function foldOf(folds: CardFolds, lift: ExerciseRow): ExerciseFold {
  if (!lift.complete) return 'inProgress'
  return folds.get(lift.exerciseId) ?? 'folded'
}

const without = (folds: CardFolds, drop: (id: ExerciseId, mark: OpenMark) => boolean): CardFolds => new Map([...folds].filter(([id, mark]) => !drop(id, mark)))

export function foldsAfter(folds: CardFolds, event: FoldEvent): CardFolds {
  switch (event.type) {
    case 'reopen':
      return new Map(folds).set(event.exerciseId, 'heldOpen')
    case 'close':
      return without(folds, (id) => id === event.exerciseId)
    case 'tick': {
      const { lift, index } = event
      const set = lift.sets[index]
      if (!set?.canTick) return folds
      if (set.done) return without(folds, (id) => id === lift.exerciseId)
      const othersFold = without(folds, (id, mark) => id !== lift.exerciseId && mark === 'justFinished')
      return lift.done + 1 === lift.sets.length ? new Map(othersFold).set(lift.exerciseId, 'justFinished') : othersFold
    }
  }
}
