import { hasId } from './ids.ts'
import type { ExerciseId } from './types.ts'
import type { Exercise } from './workouts.ts'

export const nameKey = (name: string) => name.trim().toLocaleLowerCase('pt')

export function nameMatcher(query: string): (name: string) => boolean {
  const words = nameKey(query).split(/\s+/).filter(Boolean)
  return (name) => {
    const key = nameKey(name)
    return words.every((w) => key.includes(w))
  }
}

export const findExercise = (exercises: readonly Exercise[], name: string): Exercise | undefined =>
  exercises.find((e) => nameKey(e.name) === nameKey(name))

export function trimmedName(name: string): string | null {
  const trimmed = name.trim()
  return trimmed === '' ? null : trimmed
}

export const defaultPlanName = (index: number) => `Plano de treino ${index + 1}`

export const defaultBlockName = (index: number) => `Bloco ${index < 26 ? String.fromCharCode(65 + index) : index + 1}`

export const defaultDayName = (index: number) => `Dia ${index + 1}`

export function resolveExercise(exercises: readonly Exercise[], name: string, newId: ExerciseId): { exercises: readonly Exercise[]; id: ExerciseId } | null {
  const trimmed = trimmedName(name)
  if (trimmed === null) return null
  const found = findExercise(exercises, trimmed)
  if (found) return { exercises, id: found.id }
  return hasId(exercises, newId) ? null : { exercises: [...exercises, { id: newId, name: trimmed }], id: newId }
}
