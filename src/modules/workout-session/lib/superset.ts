import type { ExerciseId } from '../../../domain/types.ts'
import { doneSets } from '../../../domain/workouts.ts'
import type { Superset, SupersetMember, WorkoutSession } from '../../../domain/workouts.ts'
import { withOptional } from './optional.ts'
import { progressOf, roundOf, roundTick } from './round.ts'
import type { RoundTick } from './round.ts'

const supersetsOf = (session: WorkoutSession): readonly Superset[] => session.supersets ?? []

const supersetOf = (session: WorkoutSession, exerciseId: ExerciseId): Superset | undefined => supersetsOf(session).find((s) => s.some((m) => m.exerciseId === exerciseId))

const kept = (supersets: readonly Superset[]): readonly Superset[] | undefined => {
  const real = supersets.filter((s) => s.length >= 2)
  return real.length > 0 ? real : undefined
}

export const withSupersets = (session: WorkoutSession, supersets: readonly Superset[]): WorkoutSession => withOptional(session, 'supersets', kept(supersets))

export function withoutFromSupersets(session: WorkoutSession, exerciseId: ExerciseId): WorkoutSession {
  const held = supersetOf(session, exerciseId)
  if (!held) return session
  return withSupersets(session, supersetsOf(session).map((s) => (s === held ? s.filter((m) => m.exerciseId !== exerciseId) : s)))
}

export function joinSuperset(session: WorkoutSession, exerciseId: ExerciseId, joining: readonly ExerciseId[]): WorkoutSession {
  const order = session.exercises.map((e) => e.exerciseId)
  const held = supersetOf(session, exerciseId)
  const block = held ?? [{ exerciseId, offset: 0 }]
  const inBlock = new Set(block.map((m) => m.exerciseId))
  const picked = order.filter((id) => joining.includes(id) && !inBlock.has(id))
  if (picked.length === 0) return session
  const round = held ? roundOf(progressOf(held, session.exercises)).number : 1
  const doneOf = (id: ExerciseId): number => {
    const exercise = session.exercises.find((e) => e.exerciseId === id)
    return exercise ? doneSets(exercise) : 0
  }
  const member = (id: ExerciseId): SupersetMember => ({ exerciseId: id, offset: doneOf(id) - (round - 1) })
  const at = block.findIndex((m) => m.exerciseId === exerciseId)
  const grown: Superset = held ? [...block.slice(0, at + 1), ...picked.map(member), ...block.slice(at + 1)] : [member(exerciseId), ...picked.map(member)]
  const trimmed = supersetsOf(session).map((s) => (s === held ? grown : s.filter((m) => !picked.includes(m.exerciseId))))
  return withSupersets(session, held ? trimmed : [...trimmed, grown])
}

export function roundTickIn(session: WorkoutSession, exerciseId: ExerciseId): RoundTick {
  const held = supersetOf(session, exerciseId)
  return held ? roundTick(progressOf(held, session.exercises), exerciseId) : { kind: 'alone' }
}
