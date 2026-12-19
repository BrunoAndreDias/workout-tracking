import { isExerciseId } from '../domain/ids.ts'
import { isRecord } from '../domain/records.ts'
import type { WorkoutSessionId } from '../domain/types.ts'
import type { FocusPick } from '../modules/workout-session/sessionFocus.ts'

const KEY = 'focusPick'

const pickIn = (saved: Record<string, unknown>): FocusPick | null => {
  if (saved.cardio === true) return { kind: 'cardio' }
  return isExerciseId(saved.exerciseId) ? { kind: 'exercise', exerciseId: saved.exerciseId } : null
}

export function restoredPick(sessionId: WorkoutSessionId): FocusPick | null {
  const state: unknown = window.history.state
  const saved = isRecord(state) ? state[KEY] : null
  return isRecord(saved) && saved.sessionId === sessionId ? pickIn(saved) : null
}

export function rememberPick(sessionId: WorkoutSessionId, pick: FocusPick | null): void {
  const state: unknown = window.history.state
  const rest = isRecord(state) ? state : {}
  const saved = pick === null ? { sessionId } : pick.kind === 'cardio' ? { sessionId, cardio: true } : { sessionId, exerciseId: pick.exerciseId }
  window.history.replaceState({ ...rest, [KEY]: saved }, '')
}
