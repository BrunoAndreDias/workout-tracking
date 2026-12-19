import { withoutExercise } from '../../../domain/cardioRows.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { cardioRows } from '../../../domain/cardioRows.ts'
import type { PlannedCardio, PlannedExercise, PlannedSuperset, WorkoutDay } from '../../../domain/workouts.ts'

const supersetsOf = (day: WorkoutDay): readonly PlannedSuperset[] => day.supersets ?? []

const supersetOf = (day: WorkoutDay, exerciseId: ExerciseId): PlannedSuperset | undefined => supersetsOf(day).find((s) => s.includes(exerciseId))

const sameLists = (a: readonly PlannedSuperset[], b: readonly PlannedSuperset[]): boolean => a.length === b.length && a.every((s, i) => s.length === b[i].length && s.every((id, j) => id === b[i][j]))

// The key is left out when there is none, and the supersets sit in the day's order.
function withSupersets(day: WorkoutDay, supersets: readonly PlannedSuperset[]): WorkoutDay {
  const order = day.exercises.map((p) => p.exerciseId)
  const kept = supersets.filter((s) => s.length >= 2).toSorted((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
  if (sameLists(kept, supersetsOf(day))) return day
  const { supersets: _old, ...rest } = day
  return kept.length > 0 ? { ...rest, supersets: kept } : rest
}

export const hasNextToJoin = (day: WorkoutDay, exerciseId: ExerciseId): boolean => {
  const i = day.exercises.findIndex((p) => p.exerciseId === exerciseId)
  if (i === -1 || i + 1 >= day.exercises.length || day.cardio?.at === i + 1) return false
  const held = supersetOf(day, exerciseId)
  return held === undefined || held !== supersetOf(day, day.exercises[i + 1].exerciseId)
}

export const joinedWithNext =
  (exerciseId: ExerciseId) =>
  (day: WorkoutDay): WorkoutDay => {
    if (!hasNextToJoin(day, exerciseId)) return day
    const next = day.exercises[day.exercises.findIndex((p) => p.exerciseId === exerciseId) + 1].exerciseId
    const before = supersetOf(day, exerciseId)
    const after = supersetOf(day, next)
    const joined = [...(before ?? [exerciseId]), ...(after ?? [next])]
    return withSupersets(day, [...supersetsOf(day).filter((s) => s !== before && s !== after), joined])
  }

// An Exercise leaving the middle of a superset splits it in two, and a part left with one Exercise is no superset.
export const leftSuperset =
  (exerciseId: ExerciseId) =>
  (day: WorkoutDay): WorkoutDay => {
    const held = supersetOf(day, exerciseId)
    if (!held) return day
    const at = held.indexOf(exerciseId)
    return withSupersets(day, [...supersetsOf(day).filter((s) => s !== held), held.slice(0, at), held.slice(at + 1)])
  }

export const swappedInSupersets =
  (exerciseId: ExerciseId, newId: ExerciseId) =>
  (day: WorkoutDay): WorkoutDay =>
    withSupersets(day, supersetsOf(day).map((s) => s.map((id) => (id === exerciseId ? newId : id))))

export function withoutPlanned(day: WorkoutDay, exerciseId: ExerciseId): WorkoutDay {
  const held = supersetOf(day, exerciseId)
  const removed = withoutExercise(day, exerciseId)
  return held ? withSupersets(removed, supersetsOf(removed).map((s) => (s === held ? s.filter((id) => id !== exerciseId) : s))) : removed
}

type PlannedRow =
  | { readonly kind: 'exercise'; readonly exercise: PlannedExercise }
  | { readonly kind: 'cardio'; readonly cardio: PlannedCardio }
  | { readonly kind: 'superset'; readonly exercises: readonly PlannedExercise[] }

// The day's rows in order, the Exercises of a superset gathered into one row.
export function plannedRows(day: WorkoutDay): PlannedRow[] {
  const rows: PlannedRow[] = []
  for (const row of cardioRows(day.exercises, day.cardio)) {
    if (row.kind === 'cardio') {
      rows.push(row)
      continue
    }
    const held = supersetOf(day, row.exercise.exerciseId)
    if (!held) rows.push(row)
    else if (held[0] === row.exercise.exerciseId) rows.push({ kind: 'superset', exercises: day.exercises.filter((p) => held.includes(p.exerciseId)) })
  }
  return rows
}
