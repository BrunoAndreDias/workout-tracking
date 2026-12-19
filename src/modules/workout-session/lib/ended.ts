import type { ExerciseId } from '../../../domain/types.ts'
import type { CardRow, ExerciseRow, SessionCard } from './card.ts'

const exercisesOf = (rows: readonly CardRow[]): readonly ExerciseRow[] => rows.flatMap((row) => (row.kind === 'exercise' ? [row.exercise] : []))

const pendingOf = (lift: ExerciseRow): number => lift.sets.filter((set) => !set.done).length

function endOf(after: SessionCard, finished: ExerciseRow): readonly ExerciseId[] {
  const block = after.blocks.find((b) => b.progress.some((m) => m.exerciseId === finished.exerciseId))
  if (!block) return [finished.exerciseId]
  return block.members.some((m) => pendingOf(m.exercise) > 0) ? [] : block.members.map((m) => m.exercise.exerciseId)
}

export function endedExercises(before: SessionCard, after: SessionCard, shown: readonly ExerciseId[]): readonly ExerciseId[] {
  const earlier = new Map(exercisesOf(before.rows).map((lift) => [lift.exerciseId, lift.done]))
  const lifts = exercisesOf(after.rows)
  const ticked = lifts.filter((lift) => lift.done > (earlier.get(lift.exerciseId) ?? lift.done))
  const cardioTicked = before.rows.some((row) => row.kind === 'cardio' && !row.cardio.done) && after.rows.some((row) => row.kind === 'cardio' && row.cardio.done)
  const finished = ticked.find((lift) => pendingOf(lift) === 0)
  if (finished) return endOf(after, finished)
  if (lifts.some((lift) => shown.includes(lift.exerciseId) && pendingOf(lift) > 0)) return []
  if (cardioTicked || ticked.some((lift) => !shown.includes(lift.exerciseId))) return []
  return shown
}
