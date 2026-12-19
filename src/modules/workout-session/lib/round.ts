import type { ExerciseId } from '../../../domain/types.ts'
import { doneSets } from '../../../domain/workouts.ts'
import type { SessionExercise, Superset } from '../../../domain/workouts.ts'

export interface MemberProgress {
  readonly exerciseId: ExerciseId
  readonly ticked: number
  readonly pending: number
}

interface Round {
  readonly number: number
  readonly rounds: number
  readonly toGo: readonly ExerciseId[]
  readonly ticked: readonly ExerciseId[]
}

export type RoundTick =
  | { readonly kind: 'alone' }
  | { readonly kind: 'inside'; readonly next: ExerciseId }
  | { readonly kind: 'ends'; readonly ticked: readonly ExerciseId[]; readonly next: ExerciseId | null }

const ids = (members: readonly MemberProgress[]): ExerciseId[] => members.map((m) => m.exerciseId)

export function progressOf(superset: Superset, exercises: readonly SessionExercise[]): readonly MemberProgress[] {
  return superset.map(({ exerciseId, offset }) => {
    const exercise = exercises.find((e) => e.exerciseId === exerciseId)
    const done = exercise ? doneSets(exercise) : 0
    return { exerciseId, ticked: Math.max(0, done - offset), pending: exercise ? exercise.sets.length - done : 0 }
  })
}

export function roundOf(members: readonly MemberProgress[]): Round {
  const open = members.filter((m) => m.pending > 0)
  if (open.length === 0) {
    const last = Math.max(1, ...members.map((m) => m.ticked))
    return { number: last, rounds: last, toGo: [], ticked: ids(members.filter((m) => m.ticked >= last)) }
  }
  const behind = Math.min(...open.map((m) => m.ticked))
  const number = behind + 1
  return {
    number,
    rounds: Math.max(...open.map((m) => m.ticked + m.pending)),
    toGo: ids(open.filter((m) => m.ticked === behind)),
    ticked: ids(members.filter((m) => m.ticked >= number)),
  }
}

const afterTick = (members: readonly MemberProgress[], exerciseId: ExerciseId): readonly MemberProgress[] =>
  members.map((m) => (m.exerciseId === exerciseId ? { ...m, ticked: m.ticked + 1, pending: m.pending - 1 } : m))

function followingToGo(members: readonly MemberProgress[], toGo: readonly ExerciseId[], exerciseId: ExerciseId): ExerciseId | null {
  const order = ids(members)
  const at = order.indexOf(exerciseId)
  const after = [...order.slice(at + 1), ...order.slice(0, at)]
  return after.find((id) => toGo.includes(id)) ?? null
}

export function roundTick(members: readonly MemberProgress[], exerciseId: ExerciseId): RoundTick {
  const member = members.find((m) => m.exerciseId === exerciseId)
  if (!member || member.pending === 0) return { kind: 'alone' }
  const before = roundOf(members)
  const others = before.toGo.filter((id) => id !== exerciseId)
  const next = followingToGo(members, others, exerciseId)
  if (next !== null) return { kind: 'inside', next }
  const after = afterTick(members, exerciseId)
  const round = roundOf(after)
  const ticked = ids(after.filter((m) => m.ticked >= before.number))
  return { kind: 'ends', ticked, next: round.toGo[0] ?? null }
}
