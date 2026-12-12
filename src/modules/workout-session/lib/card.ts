import { cardioRows } from '../../../domain/cardioRows.ts'
import { MUSCLES } from '../../../domain/catalogEntries.ts'
import { doneMuscleSets } from '../../../domain/muscles.ts'
import type { DayMuscle } from '../../../domain/muscles.ts'
import type { TimedNote } from '../../../domain/notes.ts'
import { countedCardioMinutes } from '../../../domain/sessionCardio.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { doneSets, loggedCounts } from '../../../domain/workouts.ts'
import type { LoggedSet, PlannedAtStart, SessionExercise, WorkoutDay, WorkoutSession } from '../../../domain/workouts.ts'
import { rirInTarget } from '../../suggested-target/rirInTarget.ts'
import { canTickCardio, canTickSet } from './tick.ts'

const RIR_CHIPS = [0, 1, 2, 3, 4, 5] as const

type SetRow = LoggedSet & { readonly canTick: boolean }

interface RirChip {
  readonly rir: number
  readonly chosen: boolean
  readonly inTarget: boolean
}

interface RirChips {
  readonly index: number
  readonly chips: readonly RirChip[]
}

export interface ExerciseRow {
  readonly exerciseId: ExerciseId
  readonly name: string
  readonly sets: readonly SetRow[]
  readonly done: number
  readonly complete: boolean
  readonly current: boolean
  readonly chips: RirChips | null
  readonly planned: PlannedAtStart | null
  readonly reason: string | null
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

function chipsFor(exercise: SessionExercise): RirChips | null {
  const index = exercise.sets.findIndex((s) => !s.done)
  const set = exercise.sets[index]
  if (!set) return null
  const { target } = exercise
  return { index, chips: RIR_CHIPS.map((rir) => ({ rir, chosen: set.rir === rir, inTarget: target !== undefined && rirInTarget(rir, target) })) }
}

function exerciseRow(exercise: SessionExercise, current: boolean, inPlanNow: PlannedAtStart | undefined, afterEffects: number, nameOf: (id: ExerciseId) => string): ExerciseRow {
  const { exerciseId, sets } = exercise
  const done = doneSets(exercise)
  return {
    exerciseId,
    name: nameOf(exerciseId),
    sets: sets.map((s) => ({ ...s, canTick: canTickSet(s) })),
    done,
    complete: sets.length > 0 && done === sets.length,
    current,
    chips: current ? chipsFor(exercise) : null,
    planned: exercise.planned ?? inPlanNow ?? null,
    reason: exercise.reason ?? null,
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
    muscles: MUSCLES.flatMap((muscle) => {
      const sets = trained.get(muscle) ?? 0
      return sets > 0 ? [{ muscle, sets }] : []
    }),
  }
}

export function describeSession(session: WorkoutSession, day: WorkoutDay | undefined, nameOf: (id: ExerciseId) => string): SessionCard {
  const planned = new Map(day?.exercises.map((p) => [p.exerciseId, p]))
  const current = session.exercises.find((e) => e.sets.some((s) => !s.done))?.exerciseId
  const rows = cardioRows(session.exercises, session.cardio).map((row): CardRow => {
    if (row.kind === 'cardio') return { kind: 'cardio', cardio: { done: row.cardio.done, minutes: row.cardio.minutes, canTick: canTickCardio(row.cardio) } }
    const { exercise } = row
    return { kind: 'exercise', exercise: exerciseRow(exercise, exercise.exerciseId === current, planned.get(exercise.exerciseId), session.after?.filter((a) => a.exerciseId === exercise.exerciseId).length ?? 0, nameOf) }
  })
  return { rows, tally: tally(session, nameOf) }
}
