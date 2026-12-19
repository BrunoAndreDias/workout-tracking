import type { ExerciseId } from '../../../domain/types.ts'
import type { CardRow, ExerciseRow } from './card.ts'

const exercisesOf = (rows: readonly CardRow[]): readonly ExerciseRow[] => rows.flatMap((row) => (row.kind === 'exercise' ? [row.exercise] : []))

const pendingOf = (lift: ExerciseRow): number => lift.sets.filter((set) => !set.done).length

export function endedExercise(before: readonly CardRow[], after: readonly CardRow[], shown: ExerciseId | null): ExerciseId | null {
  const earlier = new Map(exercisesOf(before).map((lift) => [lift.exerciseId, lift.done]))
  const ticked = exercisesOf(after).filter((lift) => lift.done > (earlier.get(lift.exerciseId) ?? lift.done))
  const cardioTicked = before.some((row) => row.kind === 'cardio' && !row.cardio.done) && after.some((row) => row.kind === 'cardio' && row.cardio.done)
  const finished = ticked.find((lift) => pendingOf(lift) === 0)
  if (finished) return finished.exerciseId
  const shownLift = exercisesOf(after).find((lift) => lift.exerciseId === shown)
  if (shownLift && pendingOf(shownLift) > 0) return null
  if (cardioTicked || ticked.some((lift) => lift.exerciseId !== shown)) return null
  return shown
}
