import { useState } from 'react'
import type { ExerciseId } from '../domain/types.ts'
import type { WorkoutSession } from '../domain/workouts.ts'
import { endedExercise } from '../modules/workout-session/sessionFocus.ts'
import type { CardRow } from '../modules/workout-session/sessionCard.ts'

export function useEndedExercise(session: WorkoutSession, rows: readonly CardRow[]): { ended: ExerciseId | null; close: () => void } {
  const [seen, setSeen] = useState({ session, rows })
  const [ended, setEnded] = useState<ExerciseId | null>(null)
  if (seen.session !== session) {
    setSeen({ session, rows })
    setEnded(endedExercise(seen.rows, rows, ended))
  }
  return { ended, close: () => setEnded(null) }
}
