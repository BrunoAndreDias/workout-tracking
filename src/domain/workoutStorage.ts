import { isExerciseId } from './ids.ts'
import { isRecord } from './records.ts'
import { acceptedVersion, latestVersion } from './schemaVersions.ts'
import { defaultExerciseName, withDistinctNames } from './names.ts'
import type { Exercise } from './workouts.ts'

const EXERCISE_VERSIONS = [1] as const

export const EXERCISES_SCHEMA_VERSION = latestVersion(EXERCISE_VERSIONS)

export function parseList<T>(raw: unknown, parse: (raw: unknown, index: number) => T | null): T[] | null {
  if (!Array.isArray(raw)) return null
  const items = []
  for (const [i, r] of raw.entries()) {
    const item = parse(r, i)
    if (!item) return null
    items.push(item)
  }
  return items
}

export function parseUniqueList<T>(raw: unknown, parse: (raw: unknown) => T | null, key: (item: T) => string): T[] | null {
  const items = parseList(raw, parse)
  return items && new Set(items.map(key)).size === items.length ? items : null
}

function parseExercise(raw: unknown): Exercise | null {
  if (!isRecord(raw) || !isExerciseId(raw.id) || typeof raw.name !== 'string') return null
  return { id: raw.id, name: raw.name }
}

export function parseExercises(raw: unknown): Exercise[] | null {
  if (!isRecord(raw) || acceptedVersion(raw, EXERCISE_VERSIONS) === undefined) return null
  const exercises = parseUniqueList(raw.exercises, parseExercise, (e) => e.id)
  return exercises && withDistinctNames(exercises, defaultExerciseName, [])
}
