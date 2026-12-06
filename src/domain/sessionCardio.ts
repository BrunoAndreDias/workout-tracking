import type { ExerciseId, WorkoutSessionId } from './types.ts'
import { isLoggedMinutes } from './workouts.ts'
import type { PlannedCardio, SessionCardio, SessionExercise, WorkoutSession } from './workouts.ts'

export type SessionCardioAction =
  | { type: 'addSessionCardio'; sessionId: WorkoutSessionId }
  | { type: 'setSessionCardio'; sessionId: WorkoutSessionId; minutes: number | null }
  | { type: 'setSessionCardioDone'; sessionId: WorkoutSessionId; done: boolean }
  | { type: 'removeSessionCardio'; sessionId: WorkoutSessionId }

type SessionRow = { readonly kind: 'exercise'; readonly exercise: SessionExercise } | { readonly kind: 'cardio'; readonly cardio: SessionCardio }

export function sessionRows(session: WorkoutSession): SessionRow[] {
  const rows = session.exercises.map((exercise): SessionRow => ({ kind: 'exercise', exercise }))
  if (session.cardio) rows.splice(session.cardio.at, 0, { kind: 'cardio', cardio: session.cardio })
  return rows
}

export const plannedToLogged = ({ minutes, at }: PlannedCardio): SessionCardio => ({ done: false, minutes, at })

export const countedCardioMinutes = (session: WorkoutSession): number => (session.cardio?.done && session.cardio.minutes >= 1 ? session.cardio.minutes : 0)

function withCardio(session: WorkoutSession, cardio: SessionCardio | null): WorkoutSession {
  const { cardio: _old, ...rest } = session
  return cardio === null ? rest : { ...rest, cardio }
}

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
      if (!cardio || (action.minutes !== null && !isLoggedMinutes(action.minutes))) return session
      return withCardio(session, withMinutes(cardio, action.minutes))
    case 'setSessionCardioDone':
      return cardio ? withCardio(session, withDone(cardio, action.done)) : session
    case 'removeSessionCardio':
      return cardio ? withCardio(session, null) : session
  }
}

export function withoutSessionExercise(session: WorkoutSession, exerciseId: ExerciseId): WorkoutSession {
  const index = session.exercises.findIndex((e) => e.exerciseId === exerciseId)
  if (index === -1) return session
  const exercises = session.exercises.filter((_, i) => i !== index)
  const { cardio } = session
  return cardio && index < cardio.at ? { ...session, exercises, cardio: { ...cardio, at: cardio.at - 1 } } : { ...session, exercises }
}
