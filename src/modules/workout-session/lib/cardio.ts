import { withCardio } from '../../../domain/cardioRows.ts'
import type { WorkoutSessionId } from '../../../domain/types.ts'
import { isLoggedCardioMinutes } from '../../../domain/workouts.ts'
import type { SessionCardio, WorkoutSession } from '../../../domain/workouts.ts'
import { edited, refusedBy, SESSION_RULES } from './rules.ts'
import type { Edited } from './rules.ts'
import { tickedCardio } from './tick.ts'

export type SessionCardioChange =
  | { type: 'addSessionCardio'; sessionId: WorkoutSessionId }
  | { type: 'setSessionCardio'; sessionId: WorkoutSessionId; minutes: number | null }
  | { type: 'setSessionCardioDone'; sessionId: WorkoutSessionId; done: boolean }
  | { type: 'removeSessionCardio'; sessionId: WorkoutSessionId }

function withMinutes(cardio: SessionCardio, minutes: number | null): SessionCardio {
  if (cardio.done && minutes !== null) return { ...cardio, minutes }
  return { done: false, minutes, at: cardio.at }
}

function withDone(cardio: SessionCardio, done: boolean): SessionCardio {
  if (cardio.done === done) return cardio
  if (!done) return { ...cardio, done: false }
  return tickedCardio(cardio) ?? cardio
}

const changedCardio = (session: WorkoutSession, cardio: SessionCardio, next: SessionCardio): WorkoutSession =>
  next === cardio ? session : withCardio(session, next)

export function changeCardio(session: WorkoutSession, change: SessionCardioChange): Edited<WorkoutSession> {
  const { cardio } = session
  if (change.type === 'addSessionCardio') return edited(cardio ? session : withCardio(session, { done: false, minutes: null, at: session.exercises.length }))
  if (!cardio) return refusedBy(SESSION_RULES.cardio)
  switch (change.type) {
    case 'setSessionCardio':
      if (change.minutes !== null && !isLoggedCardioMinutes(change.minutes)) return refusedBy(SESSION_RULES.cardioMinutes)
      return edited(withCardio(session, withMinutes(cardio, change.minutes)))
    case 'setSessionCardioDone':
      return edited(changedCardio(session, cardio, withDone(cardio, change.done)))
    case 'removeSessionCardio':
      return edited(withCardio(session, null))
  }
}
