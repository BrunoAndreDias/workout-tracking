import { withoutExercise } from '../../../domain/cardioRows.ts'
import { resolveExercise } from '../../../domain/names.ts'
import { editNote } from '../../../domain/notes.ts'
import type { Rating } from '../../../domain/rating.ts'
import { lastDoneSets } from '../../../domain/sessions.ts'
import type { ExerciseId, IsoDate, LocalDateTime, WorkoutSessionId } from '../../../domain/types.ts'
import { EMPTY_SET, isPainful } from '../../../domain/workouts.ts'
import type { Exercise, LoggedSet, PendingSet, SessionExercise, WorkoutSession } from '../../../domain/workouts.ts'
import { changeCardio } from './cardio.ts'
import type { SessionCardioChange } from './cardio.ts'
import { brokenSessionRule } from './check.ts'
import { editAfterEffect, withOptional } from './optional.ts'
import { edited, refusedBy, SESSION_RULES, thenEdit } from './rules.ts'
import type { Edited, SessionRule } from './rules.ts'
import { addSet, removeSet, setDone, setKg, setOwnRir, setReps } from './sets.ts'

export type SessionChange =
  | { type: 'addSessionExercise'; sessionId: WorkoutSessionId; name: string; newExerciseId: ExerciseId }
  | { type: 'removeSessionExercise'; sessionId: WorkoutSessionId; exerciseId: ExerciseId }
  | { type: 'addSet'; sessionId: WorkoutSessionId; exerciseId: ExerciseId }
  | { type: 'setSetKg'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; index: number; kg: number | null }
  | { type: 'setSetReps'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; index: number; reps: number | null }
  | { type: 'setSetRir'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; index: number; rir: number | null }
  | { type: 'setExerciseRir'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; rir: number | null }
  | { type: 'setExercisePain'; sessionId: WorkoutSessionId; exerciseId: ExerciseId; pain: number | null }
  | { type: 'lowerLoadAfterPain'; sessionId: WorkoutSessionId; exerciseId: ExerciseId }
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

interface SessionRefusal {
  readonly change: SessionChange['type']
  readonly rule: SessionRule
}

export interface SessionAfter {
  readonly session: WorkoutSession
  readonly exercises: readonly Exercise[]
}

type SessionChanged =
  | ({ readonly kind: 'accepted' } & SessionAfter)
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'refused'; readonly reason: SessionRefusal }

type Applied = ({ readonly kind: 'applied' } & SessionAfter) | { readonly kind: 'refused'; readonly rule: SessionRule }

function updateExercise(session: WorkoutSession, exerciseId: ExerciseId, fn: (exercise: SessionExercise) => Edited<SessionExercise>): Edited<WorkoutSession> {
  const exercise = session.exercises.find((e) => e.exerciseId === exerciseId)
  if (!exercise) return refusedBy(SESSION_RULES.knownExercise)
  return thenEdit(fn(exercise), (next) => (next === exercise ? session : { ...session, exercises: session.exercises.map((e) => (e === exercise ? next : e)) }))
}

const updateSets = (session: WorkoutSession, exerciseId: ExerciseId, fn: (sets: readonly LoggedSet[]) => Edited<readonly LoggedSet[]>): Edited<WorkoutSession> =>
  updateExercise(session, exerciseId, (e) => thenEdit(fn(e.sets), (sets) => (sets === e.sets ? e : { ...e, sets })))

function addExercise(session: WorkoutSession, change: Extract<SessionChange, { type: 'addSessionExercise' }>, history: SessionHistory): Applied {
  const resolved = resolveExercise(history.exercises, change.name, change.newExerciseId)
  switch (resolved.kind) {
    case 'blank':
      return { kind: 'refused', rule: SESSION_RULES.names }
    case 'idTaken':
      return { kind: 'refused', rule: SESSION_RULES.exerciseIdTaken }
    case 'resolved': {
      if (session.exercises.some((e) => e.exerciseId === resolved.id)) return { kind: 'applied', session, exercises: resolved.exercises }
      const last = lastDoneSets(history.sessions, resolved.id, session.date)?.sets
      const sets = last?.map((d): PendingSet => ({ done: false, kg: d.kg, reps: d.reps, rir: null })) ?? [EMPTY_SET]
      return { kind: 'applied', session: { ...session, exercises: [...session.exercises, { exerciseId: resolved.id, sets }] }, exercises: resolved.exercises }
    }
  }
}

function removeExercise(session: WorkoutSession, exerciseId: ExerciseId): Edited<WorkoutSession> {
  if (!session.exercises.some((e) => e.exerciseId === exerciseId)) return refusedBy(SESSION_RULES.knownExercise)
  const after = session.after?.filter((a) => a.exerciseId !== exerciseId)
  return edited(withOptional(withoutExercise(session, exerciseId), 'after', after?.length ? after : undefined))
}

function setPain(exercise: SessionExercise, pain: number | null): SessionExercise {
  const scored = withOptional(exercise, 'pain', pain ?? undefined)
  return isPainful(pain) ? scored : withOptional(scored, 'lowerLoad', undefined)
}

function changeOne(session: WorkoutSession, change: Exclude<SessionChange, { type: 'addSessionExercise' }>): Edited<WorkoutSession> {
  switch (change.type) {
    case 'removeSessionExercise':
      return removeExercise(session, change.exerciseId)
    case 'addSet':
      return updateSets(session, change.exerciseId, addSet)
    case 'setSetKg':
      return updateSets(session, change.exerciseId, (sets) => setKg(sets, change.index, change.kg))
    case 'setSetReps':
      return updateSets(session, change.exerciseId, (sets) => setReps(sets, change.index, change.reps))
    case 'setSetRir':
      return updateSets(session, change.exerciseId, (sets) => setOwnRir(sets, change.index, change.rir))
    case 'setExerciseRir':
      return updateExercise(session, change.exerciseId, (e) => edited(withOptional(e, 'rir', change.rir ?? undefined)))
    case 'setExercisePain':
      return updateExercise(session, change.exerciseId, (e) => edited(setPain(e, change.pain)))
    case 'lowerLoadAfterPain':
      return updateExercise(session, change.exerciseId, (e) => edited(withOptional(e, 'lowerLoad', true)))
    case 'setSetDone':
      return updateSets(session, change.exerciseId, (sets) => setDone(sets, change.index, change.done))
    case 'removeSet':
      return updateSets(session, change.exerciseId, (sets) => removeSet(sets, change.index))
    case 'setExerciseNote':
      return updateExercise(session, change.exerciseId, (e) => edited(withOptional(e, 'note', editNote(e.note, change.text, change.now))))
    case 'setSessionNote':
      return edited(withOptional(session, 'note', editNote(session.note, change.text, change.now)))
    case 'setSessionFeel':
      return edited(withOptional(session, 'feel', change.feel ?? undefined))
    case 'setAfterEffect':
      return editAfterEffect(session, change.date, change.exerciseId, change.text, change.now)
    case 'addSessionCardio':
    case 'setSessionCardio':
    case 'setSessionCardioDone':
    case 'removeSessionCardio':
      return changeCardio(session, change)
  }
}

function applyChange(session: WorkoutSession, change: SessionChange, history: SessionHistory): Applied {
  if (change.type === 'addSessionExercise') return addExercise(session, change, history)
  const next = changeOne(session, change)
  return next.kind === 'refused' ? next : { kind: 'applied', session: next.value, exercises: history.exercises }
}

export function changeSession(session: WorkoutSession, change: SessionChange, history: SessionHistory): SessionChanged {
  const after = applyChange(session, change, history)
  switch (after.kind) {
    case 'refused':
      return { kind: 'refused', reason: { change: change.type, rule: after.rule } }
    case 'applied': {
      if (after.session === session && after.exercises === history.exercises) return { kind: 'unchanged' }
      const rule = brokenSessionRule(after.session)
      if (rule !== null) return { kind: 'refused', reason: { change: change.type, rule } }
      return { kind: 'accepted', session: after.session, exercises: after.exercises }
    }
  }
}
