import { roundKg } from '../../../domain/numbers.ts'
import { EMPTY_SET } from '../../../domain/workouts.ts'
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

// Typing into a set carries on to the pending sets after it that still held the value it replaced,
// so one entry fills the rest of the Exercise's untouched sets (a set the user changed or ticked stays).
function followingPending(sets: Sets, index: number, field: 'kg' | 'reps', value: number | null, fn: (s: LoggedSet) => LoggedSet): Edited<Sets> {
  const old = sets[index]
  if (!old) return refusedBy(SESSION_RULES.knownSet)
  const before = old[field]
  const next = sets.map((s, i): LoggedSet => {
    if (i === index) return fn(s)
    return i > index && value !== before && !s.done && s[field] === before ? { ...s, [field]: value } : s
  })
  return edited(next.every((s, i) => s === sets[i]) ? sets : next)
}

export function setKg(sets: Sets, index: number, kg: number | null): Edited<Sets> {
  const rounded = kg === null ? null : roundKg(kg)
  return followingPending(sets, index, 'kg', rounded, (s) => (s.kg === rounded ? s : { ...s, kg: rounded }))
}

export function setReps(sets: Sets, index: number, reps: number | null): Edited<Sets> {
  return followingPending(sets, index, 'reps', reps, (s): LoggedSet => {
    if (s.done && reps !== null) return s.reps === reps ? s : { ...s, reps }
    return !s.done && s.reps === reps ? s : { ...s, done: false, reps }
  })
}

export const setOwnRir = (sets: Sets, index: number, rir: number | null): Edited<Sets> => changeAt(sets, index, (s) => (s.rir === rir ? s : { ...s, rir }))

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
  return edited([...sets, last ? { ...last, done: false, rir: null } : EMPTY_SET])
}
