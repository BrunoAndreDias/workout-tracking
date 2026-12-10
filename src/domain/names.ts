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

export const defaultExerciseName = (index: number) => `Exercício ${index + 1}`

export const defaultMaterialName = (index: number) => `Material ${index + 1}`

export const defaultGymName = (index: number) => `Local ${index + 1}`

function freeName(taken: ReadonlySet<string>, key: (name: string) => string, candidate: (n: number) => string, from: number): string {
  let n = from
  while (taken.has(key(candidate(n)))) n++
  return candidate(n)
}

export function withDefaultNames<T extends { readonly name: string }>(items: readonly T[], defaultName: (index: number) => string): T[] {
  const names = items.map((item) => trimmedName(item.name))
  const taken = new Set(names.filter((name) => name !== null))
  return items.map((item, i) => {
    const kept = names[i]
    if (kept !== null) return kept === item.name ? item : { ...item, name: kept }
    const name = freeName(taken, (n) => n, defaultName, i)
    taken.add(name)
    return { ...item, name }
  })
}

export function withDistinctNames<T extends { readonly name: string }>(items: readonly T[], defaultName: (index: number) => string, reserved: readonly string[]): T[] {
  const names = items.map((item) => trimmedName(item.name))
  const reservedKeys = new Set(reserved.map(nameKey))
  const kept = new Map<string, number>()
  names.forEach((name, i) => {
    if (name !== null && !reservedKeys.has(nameKey(name)) && !kept.has(nameKey(name))) kept.set(nameKey(name), i)
  })
  const taken = new Set([...reservedKeys, ...kept.keys()])
  return items.map((item, i) => {
    const name = names[i]
    if (name !== null && kept.get(nameKey(name)) === i) return name === item.name ? item : { ...item, name }
    const free = name === null ? freeName(taken, nameKey, defaultName, i) : freeName(taken, nameKey, (n) => `${name} (${n})`, 2)
    taken.add(nameKey(free))
    return { ...item, name: free }
  })
}

type ExerciseResolved =
  | { readonly kind: 'resolved'; readonly exercises: readonly Exercise[]; readonly id: ExerciseId }
  | { readonly kind: 'blank' }
  | { readonly kind: 'idTaken' }

export function resolveExercise(exercises: readonly Exercise[], name: string, newId: ExerciseId): ExerciseResolved {
  const trimmed = trimmedName(name)
  if (trimmed === null) return { kind: 'blank' }
  const found = findExercise(exercises, trimmed)
  if (found) return { kind: 'resolved', exercises, id: found.id }
  return hasId(exercises, newId) ? { kind: 'idTaken' } : { kind: 'resolved', exercises: [...exercises, { id: newId, name: trimmed }], id: newId }
}
