import type { WorkoutSession } from '../../../../domain/workouts.ts'
import { readWorkoutSessions, WORKOUT_SESSIONS_SCHEMA_VERSION } from '../document.ts'

export const storedSessions = (sessions: readonly unknown[]) => ({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions })

export function sessionsRead(raw: unknown): WorkoutSession[] {
  const read = readWorkoutSessions(raw)
  if (read.kind === 'refused') throw new Error(`The stored sessions were refused: ${read.rule}`)
  return read.sessions
}
