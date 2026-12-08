import { withoutExercise } from '../../../domain/cardioRows.ts'
import { resolveExercise } from '../../../domain/names.ts'
import { editNote } from '../../../domain/notes.ts'
import type { Rating } from '../../../domain/rating.ts'
import { lastDoneSets } from '../../../domain/sessions.ts'
import type { ExerciseId, IsoDate, LocalDateTime, WorkoutSessionId } from '../../../domain/types.ts'
import { EMPTY_SET } from '../../../domain/workouts.ts'
import type { Exercise, LoggedSet, PendingSet, SessionExercise, WorkoutSession } from '../../../domain/workouts.ts'
import { changeCardio } from './cardio.ts'
import type { SessionCardioChange } from './cardio.ts'
import { editAfterEffect, withOptional } from './optional.ts'
import { addSet, removeSet, setDone, setKg, setReps, tapRir } from './sets.ts'

export type SessionChange =
  | { type: 'addSessionExercise'; sessionId: WorkoutSessionId; name: string; newExerciseId: ExerciseId }
  | { type: 'removeSessionExercise'; sessionId: WorkoutSessionId; exerciseId: ExerciseId }
  | { type: 'addSet'; sessionId: WorkoutSessionId; exerciseId: ExerciseId }
  | { type: 'setSetKg'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; index: number; kg: number | null }
  | { type: 'setSetReps'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; index: number; reps: number | null }
  | { type: 'tapSetRir'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; index: number; rir: number }
  | { type: 'setSetDone'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; index: number; done: boolean }
  | { type: 'removeSet'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; index: number }
  | { type: 'setExerciseNote'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; text: string; now: LocalDateTime }
  | { type: 'setSessionNote'; sessionId: WorkoutSessionId; text: string; now: LocalDateTime }
  | { type: 'setSessionFeel'; sessionId: WorkoutSessionId; feel: Rating | null }
  | { type: 'setAfterEffect'; sessionId: WorkoutSessionId; date: IsoDate; exerciseId: ExerciseId | null; text: string; now: LocalDateTime }
  | SessionCardioChange

export interface SessionHistory {
  readonly exercises: readonly Exercise[]
  readonly sessions: readonly WorkoutSession[]
}

export interface SessionChanged {
  readonly session: WorkoutSession
  readonly exercises: readonly Exercise[]
}

function updateExercise(session: WorkoutSession, exerciseId: ExerciseId, fn: (exercise: SessionExercise) => SessionExercise): WorkoutSession {
  const exercise = session.exercises.find((e) => e.exerciseId === exerciseId)
  const next = exercise && fn(exercise)
  if (!next || next === exercise) return session
  return { ...session, exercises: session.exercises.map((e) => (e === exercise ? next : e)) }
}

const updateSets = (session: WorkoutSession, exerciseId: ExerciseId, fn: (sets: readonly LoggedSet[]) => readonly LoggedSet[]): WorkoutSession =>
  updateExercise(session, exerciseId, (e) => {
    const sets = fn(e.sets)
    return sets === e.sets ? e : { ...e, sets }
  })

function addExercise(session: WorkoutSession, change: Extract<SessionChange, { type: 'addSessionExercise' }>, history: SessionHistory): SessionChanged {
  const resolved = resolveExercise(history.exercises, change.name, change.newExerciseId)
  if (!resolved) return { session, exercises: history.exercises }
  if (session.exercises.some((e) => e.exerciseId === resolved.id)) return { session, exercises: resolved.exercises }
  const last = lastDoneSets(history.sessions, resolved.id, session.date)?.sets
  const sets = last?.map((d): PendingSet => ({ done: false, kg: d.kg, reps: d.reps, rir: null })) ?? [EMPTY_SET]
  return { session: { ...session, exercises: [...session.exercises, { exerciseId: resolved.id, sets }] }, exercises: resolved.exercises }
}

function removeExercise(session: WorkoutSession, exerciseId: ExerciseId): WorkoutSession {
  const after = session.after?.filter((a) => a.exerciseId !== exerciseId)
  return withOptional(withoutExercise(session, exerciseId), 'after', after?.length ? after : undefined)
}

function changeOne(session: WorkoutSession, change: Exclude<SessionChange, { type: 'addSessionExercise' }>): WorkoutSession {
  switch (change.type) {
    case 'removeSessionExercise':
      return removeExercise(session, change.exerciseId)
    case 'addSet':
      return updateSets(session, change.exerciseId, addSet)
    case 'setSetKg':
      return updateSets(session, change.exerciseId, (sets) => setKg(sets, change.index, change.kg))
    case 'setSetReps':
      return updateSets(session, change.exerciseId, (sets) => setReps(sets, change.index, change.reps))
    case 'tapSetRir':
      return updateSets(session, change.exerciseId, (sets) => tapRir(sets, change.index, change.rir))
    case 'setSetDone':
      return updateSets(session, change.exerciseId, (sets) => setDone(sets, change.index, change.done))
    case 'removeSet':
      return updateSets(session, change.exerciseId, (sets) => removeSet(sets, change.index))
    case 'setExerciseNote':
      return updateExercise(session, change.exerciseId, (e) => withOptional(e, 'note', editNote(e.note, change.text, change.now)))
    case 'setSessionNote':
      return withOptional(session, 'note', editNote(session.note, change.text, change.now))
    case 'setSessionFeel':
      return withOptional(session, 'feel', change.feel ?? undefined)
    case 'setAfterEffect':
      return editAfterEffect(session, change.date, change.exerciseId, change.text, change.now)
    case 'addSessionCardio':
    case 'setSessionCardio':
    case 'setSessionCardioDone':
    case 'removeSessionCardio':
      return changeCardio(session, change)
  }
}

export function changeSession(session: WorkoutSession, change: SessionChange, history: SessionHistory): SessionChanged {
  if (change.type === 'addSessionExercise') return addExercise(session, change, history)
  return { session: changeOne(session, change), exercises: history.exercises }
}
