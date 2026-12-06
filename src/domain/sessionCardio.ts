import { withCardio } from './cardioRows.ts'
import type { WorkoutSessionId } from './types.ts'
import { isLoggedCardioMinutes } from './workouts.ts'
import type { PlannedCardio, SessionCardio, WorkoutSession } from './workouts.ts'

export type SessionCardioAction =
  | { type: 'addSessionCardio'; sessionId: WorkoutSessionId }
  | { type: 'setSessionCardio'; sessionId: WorkoutSessionId; minutes: number | null }
  | { type: 'setSessionCardioDone'; sessionId: WorkoutSessionId; done: boolean }
  | { type: 'removeSessionCardio'; sessionId: WorkoutSessionId }

export const cardioFromPlan = ({ minutes, at }: PlannedCardio): SessionCardio => ({ done: false, minutes, at })

export const countedCardioMinutes = (session: WorkoutSession): number => (session.cardio?.done && session.cardio.minutes >= 1 ? session.cardio.minutes : 0)

function withMinutes(cardio: SessionCardio, minutes: number | null): SessionCardio {
  if (cardio.done && minutes !== null) return { ...cardio, minutes }
  return { done: false, minutes, at: cardio.at }
}

function withDone(cardio: SessionCardio, done: boolean): SessionCardio {
  if (!done) return { ...cardio, done: false }
  return cardio.minutes === null ? cardio : { ...cardio, done: true, minutes: cardio.minutes }
}

export function sessionCardioReducer(session: WorkoutSession, action: SessionCardioAction): WorkoutSession {
  const { cardio } = session
  switch (action.type) {
    case 'addSessionCardio':
      return cardio ? session : withCardio(session, { done: false, minutes: null, at: session.exercises.length })
    case 'setSessionCardio':
      if (!cardio || (action.minutes !== null && !isLoggedCardioMinutes(action.minutes))) return session
      return withCardio(session, withMinutes(cardio, action.minutes))
    case 'setSessionCardioDone':
      return cardio ? withCardio(session, withDone(cardio, action.done)) : session
    case 'removeSessionCardio':
      return cardio ? withCardio(session, null) : session
  }
}
