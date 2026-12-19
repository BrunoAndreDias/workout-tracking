import { useState } from 'react'
import type { ExerciseId } from '../domain/types.ts'
import type { WorkoutSession } from '../domain/workouts.ts'
import { endedExercises } from '../modules/workout-session/sessionFocus.ts'
import type { ExerciseRow, SessionCard } from '../modules/workout-session/sessionCard.ts'

export function useEndedExercise(session: WorkoutSession, card: SessionCard): { lifts: readonly ExerciseRow[]; close: () => void } {
  const [seen, setSeen] = useState({ session, card })
  const [ended, setEnded] = useState<readonly ExerciseId[]>([])
  if (seen.session !== session) {
    setSeen({ session, card })
    setEnded(endedExercises(seen.card, card, ended))
  }
  const rows = card.rows.flatMap((row) => (row.kind === 'exercise' ? [row.exercise] : []))
  const lifts = ended.flatMap((id) => rows.filter((lift) => lift.exerciseId === id))
  return { lifts: lifts.every((lift) => lift.done === lift.sets.length) ? lifts : [], close: () => setEnded([]) }
}
