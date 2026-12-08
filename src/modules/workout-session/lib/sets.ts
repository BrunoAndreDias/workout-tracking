import { EMPTY_SET } from '../../../domain/workouts.ts'
import type { LoggedSet } from '../../../domain/workouts.ts'

export interface SetValues {
  readonly kg: number | null
  readonly reps: number | null
  readonly rir: number | null
}

export function setValues(sets: readonly LoggedSet[], index: number, values: SetValues): readonly LoggedSet[] {
  const old = sets[index]
  if (!old) return sets
  const set: LoggedSet = old.done && values.reps !== null ? { ...values, done: true, reps: values.reps } : { ...values, done: false }
  const forward = values.rir !== null && values.rir !== old.rir ? sets.findIndex((s, i) => i > index && !s.done && s.rir === null) : -1
  return sets.map((s, i) => (i === index ? set : i === forward ? { ...s, rir: values.rir } : s))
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
