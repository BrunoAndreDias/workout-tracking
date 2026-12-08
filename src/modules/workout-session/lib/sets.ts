import { roundKg } from '../../../domain/numbers.ts'
import { EMPTY_SET, isKg, isReps, isRir } from '../../../domain/workouts.ts'
import type { LoggedSet } from '../../../domain/workouts.ts'

const changeAt = (sets: readonly LoggedSet[], index: number, fn: (set: LoggedSet) => LoggedSet): readonly LoggedSet[] =>
  sets.map((s, i) => (i === index ? fn(s) : s))

export function setKg(sets: readonly LoggedSet[], index: number, kg: number | null): readonly LoggedSet[] {
  if (kg !== null && !isKg(kg)) return sets
  return changeAt(sets, index, (s) => ({ ...s, kg: kg === null ? null : roundKg(kg) }))
}

export function setReps(sets: readonly LoggedSet[], index: number, reps: number | null): readonly LoggedSet[] {
  if (reps !== null && !isReps(reps)) return sets
  return changeAt(sets, index, (s): LoggedSet => (s.done && reps !== null ? { ...s, reps } : { ...s, done: false, reps }))
}

export function tapRir(sets: readonly LoggedSet[], index: number, rir: number): readonly LoggedSet[] {
  const old = sets[index]
  if (!old || !isRir(rir)) return sets
  if (old.rir === rir) return changeAt(sets, index, (s) => ({ ...s, rir: null }))
  const forward = sets.findIndex((s, i) => i > index && !s.done && s.rir === null)
  return sets.map((s, i) => (i === index || i === forward ? { ...s, rir } : s))
}

export function setDone(sets: readonly LoggedSet[], index: number, done: boolean): readonly LoggedSet[] {
  return sets.map((s, i): LoggedSet => {
    if (i !== index || s.done === done) return s
    if (!done) return { ...s, done: false }
    return s.reps === null ? s : { ...s, done: true, reps: s.reps }
  })
}

export function addSet(sets: readonly LoggedSet[]): readonly LoggedSet[] {
  const last = sets[sets.length - 1]
  return [...sets, last ? { ...last, done: false } : EMPTY_SET]
}
