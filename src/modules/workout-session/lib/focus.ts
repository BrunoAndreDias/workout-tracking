import { roundKg } from '../../../domain/numbers.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { isDone } from '../../../domain/workouts.ts'
import type { DoneSet, SessionExercise, WorkoutSession } from '../../../domain/workouts.ts'
import { canTickSet } from './tick.ts'

export interface NextSet {
  readonly exerciseId: ExerciseId
  readonly name: string
  readonly setNumber: number
  readonly kg: number | null
  readonly reps: number | null
  readonly canTick: boolean
}

const firstPending = (exercise: SessionExercise): number => exercise.sets.findIndex((set) => !set.done)

export function nextSet(session: WorkoutSession, lastTicked: ExerciseId | null, nameOf: (id: ExerciseId) => string): NextSet | null {
  const last = session.exercises.filter((e) => e.exerciseId === lastTicked)
  for (const exercise of [...last, ...session.exercises]) {
    const index = firstPending(exercise)
    const set = exercise.sets[index]
    if (set) return { exerciseId: exercise.exerciseId, name: nameOf(exercise.exerciseId), setNumber: index + 1, kg: set.kg, reps: set.reps, canTick: canTickSet(set) }
  }
  return null
}

export interface WentUp {
  readonly exerciseId: ExerciseId
  readonly name: string
  readonly kg: number | null
  readonly reps: number
  readonly gain: { readonly unit: 'kg' | 'reps'; readonly by: number }
}

const load = (set: DoneSet): number => set.kg ?? 0

const beats = (a: DoneSet, b: DoneSet): boolean => load(a) > load(b) || (load(a) === load(b) && a.reps > b.reps)

function bestSet(exercise: SessionExercise | undefined): DoneSet | null {
  return exercise?.sets.filter(isDone).reduce<DoneSet | null>((best, set) => (best === null || beats(set, best) ? set : best), null) ?? null
}

function lastEarlierBest(sessions: readonly WorkoutSession[], session: WorkoutSession, exerciseId: ExerciseId): DoneSet | null {
  const at = sessions.indexOf(session)
  const earlier = sessions.flatMap((s, index) => (s.date < session.date || (s.date === session.date && index < at) ? [{ s, index }] : []))
  const held = earlier.flatMap(({ s, index }) => {
    const best = bestSet(s.exercises.find((e) => e.exerciseId === exerciseId))
    return best === null ? [] : [{ date: s.date, index, best }]
  })
  const last = held.reduce<(typeof held)[number] | null>((latest, one) => (latest === null || one.date > latest.date || (one.date === latest.date && one.index > latest.index) ? one : latest), null)
  return last?.best ?? null
}

export function wentUp(sessions: readonly WorkoutSession[], session: WorkoutSession, nameOf: (id: ExerciseId) => string): readonly WentUp[] {
  return session.exercises.flatMap((exercise) => {
    const now = bestSet(exercise)
    const before = now && lastEarlierBest(sessions, session, exercise.exerciseId)
    if (now === null || before === null || !beats(now, before)) return []
    const gain = load(now) > load(before) ? { unit: 'kg' as const, by: roundKg(load(now) - load(before)) } : { unit: 'reps' as const, by: now.reps - before.reps }
    return [{ exerciseId: exercise.exerciseId, name: nameOf(exercise.exerciseId), kg: now.kg, reps: now.reps, gain }]
  })
}
