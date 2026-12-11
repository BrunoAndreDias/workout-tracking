import { roundKg } from '../../../domain/numbers.ts'
import { EMPTY_SET, isKg, isReps, isRir } from '../../../domain/workouts.ts'
import type { LoggedSet } from '../../../domain/workouts.ts'
import { edited, refusedBy, SESSION_RULES } from './rules.ts'
import type { Edited } from './rules.ts'
import { tickedSet } from './tick.ts'

type Sets = readonly LoggedSet[]

function changeAt(sets: Sets, index: number, fn: (set: LoggedSet) => LoggedSet): Edited<Sets> {
  const old = sets[index]
  if (!old) return refusedBy(SESSION_RULES.knownSet)
  const next = fn(old)
  return edited(next === old ? sets : sets.map((s, i) => (i === index ? next : s)))
}

export function setKg(sets: Sets, index: number, kg: number | null): Edited<Sets> {
  if (kg !== null && !isKg(kg)) return refusedBy(SESSION_RULES.kg)
  return changeAt(sets, index, (s) => ({ ...s, kg: kg === null ? null : roundKg(kg) }))
}

export function setReps(sets: Sets, index: number, reps: number | null): Edited<Sets> {
  if (reps !== null && !isReps(reps)) return refusedBy(SESSION_RULES.reps)
  return changeAt(sets, index, (s): LoggedSet => (s.done && reps !== null ? { ...s, reps } : { ...s, done: false, reps }))
}

export function tapRir(sets: Sets, index: number, rir: number): Edited<Sets> {
  const old = sets[index]
  if (!old) return refusedBy(SESSION_RULES.knownSet)
  if (!isRir(rir)) return refusedBy(SESSION_RULES.rir)
  if (old.rir === rir) return changeAt(sets, index, (s) => ({ ...s, rir: null }))
  const forward = sets.findIndex((s, i) => i > index && !s.done && s.rir === null)
  return edited(sets.map((s, i) => (i === index || i === forward ? { ...s, rir } : s)))
}

export function setDone(sets: Sets, index: number, done: boolean): Edited<Sets> {
  return changeAt(sets, index, (s): LoggedSet => {
    if (s.done === done) return s
    if (!done) return { ...s, done: false }
    return tickedSet(s) ?? s
  })
}

export const removeSet = (sets: Sets, index: number): Edited<Sets> =>
  sets[index] ? edited(sets.filter((_, i) => i !== index)) : refusedBy(SESSION_RULES.knownSet)

export function addSet(sets: Sets): Edited<Sets> {
  const last = sets[sets.length - 1]
  return edited([...sets, last ? { ...last, done: false } : EMPTY_SET])
}
