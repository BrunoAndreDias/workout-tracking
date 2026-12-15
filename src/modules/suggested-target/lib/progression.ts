import { kgText, MAX_TYPED, rangeText, roundKg } from '../../../domain/numbers.ts'
import { EPLEY_REPS, estimatedOneRepMax } from '../../../domain/oneRepMax.ts'
import type { DoneSet, RepRange, RirTarget } from '../../../domain/workouts.ts'
import { inTarget } from './rir.ts'

const LOAD_INCREMENT = 2.5
const SMALL_LOAD_INCREMENT = 1
const SMALL_LOAD_BELOW = 25

interface Suggestion {
  readonly kg: number | null
  readonly reps: number
  readonly note: string
}

interface Logged {
  readonly sets: readonly DoneSet[]
  readonly aimed: RirTarget
}

interface ProgressionInput {
  readonly last: Logged
  readonly before: Logged | null
  readonly next: RirTarget
  readonly range: RepRange
}

type Effort = 'failure' | 'harder' | 'on' | 'easy'

function effort(rir: number | null, aimed: RirTarget): Effort {
  if (rir === null || inTarget(rir, aimed)) return 'on'
  if (rir > aimed.max) return 'easy'
  return rir === 0 ? 'failure' : 'harder'
}

const CAUSE: Record<Effort, string> = { failure: 'Chegou à falha: ', harder: 'Mais duro do que o alvo: ', on: '', easy: 'Sobraram repetições: ' }

const MAX_REPS_UP = 2
const STEP: Record<Effort, number> = { failure: -1, harder: 0, on: 1, easy: MAX_REPS_UP }

const clamp = (n: number, range: RepRange) => Math.min(Math.max(n, range.min), range.max)
const loadText = (kg: number | null) => (kg === null ? 'peso corporal' : kgText(kg))
const sentence = (cause: string, text: string) => (cause ? cause + text : text[0].toUpperCase() + text.slice(1))

function loadStep(load: number, direction: 1 | -1): number | null {
  const step = load < SMALL_LOAD_BELOW ? SMALL_LOAD_INCREMENT : LOAD_INCREMENT
  const next = roundKg(load + direction * step)
  return next > 0 && next <= MAX_TYPED ? next : null
}

function effortChange(previous: RirTarget, next: RirTarget): string {
  if (next.light && !previous.light) return ` Semana leve: alvo RIR ${rangeText(next)}.`
  if (previous.light && !next.light) return ` Volta ao alvo RIR ${rangeText(next)}.`
  if (previous.min === next.min && previous.max === next.max) return ''
  return ` Novo alvo: RIR ${rangeText(next)}.`
}

// The reps a session's done sets call for next, read at its last set's load against the target it aimed at.
function nextRepsOf(logged: Logged, next: RirTarget) {
  const last = logged.sets.at(-1)
  if (!last) return null
  const load = last.kg
  const atLoad = logged.sets.filter((s) => s.kg === load)
  const moves = atLoad.map((set) => {
    const setEffort = effort(set.rir, logged.aimed)
    return { set, effort: setEffort, reps: set.reps + STEP[setEffort] }
  })
  const hardest = moves.reduce((a, b) => (b.reps < a.reps ? b : a))
  const lowest = Math.min(...atLoad.map((s) => s.reps))
  return { load, atLoad, hardest, reps: Math.min(hardest.reps + logged.aimed.min - next.min, lowest + MAX_REPS_UP) }
}

// One session below the range is noise; the load drops only when the session before, at the same load, fell below it too.
function belowBefore(input: ProgressionInput, load: number | null): boolean {
  const before = input.before && nextRepsOf(input.before, input.last.aimed)
  return before !== null && before.load === load && before.reps < input.range.min
}

export function progress(input: ProgressionInput): Suggestion | null {
  const read = nextRepsOf(input.last, input.next)
  if (!read) return null
  const { next, range } = input
  const previous = input.last.aimed
  const { load, atLoad, hardest, reps } = read
  const logged = hardest.set.rir === null ? '' : `RIR ${hardest.set.rir}, `
  const summary = `Última: ${loadText(load)} × ${atLoad.map((s) => s.reps).join('/')} · ${logged}alvo ${rangeText(previous)}.${effortChange(previous, next)}`

  const direction = reps > range.max ? 1 : reps < range.min ? -1 : 0
  const stepped = direction === 0 || (load === null && direction < 0) ? null : loadStep(load ?? 0, direction)
  const heldDrop = direction < 0 && !belowBefore(input, load) ? stepped : null
  const kg = heldDrop === null ? stepped : null
  if (kg === null) {
    const kept = clamp(reps, range)
    const repsUnchanged = atLoad.every((s) => s.reps === kept)
    const advice = repsUnchanged ? `mantém ${loadText(load)} × ${kept}.` : `faz ${kept} com ${loadText(load)}.`
    const warning = heldDrop === null ? '' : ` Se o próximo treino também ficar abaixo de ${rangeText(range)}, desce para ${kgText(heldDrop)}.`
    return { kg: load, reps: kept, note: `${summary} ${sentence(CAUSE[hardest.effort], advice)}${warning}` }
  }
  const capacity = hardest.set.reps + (hardest.set.rir ?? previous.min)
  const oneRepMax = estimatedOneRepMax(load ?? 0, capacity)
  const nextReps = clamp(Math.floor(EPLEY_REPS * (oneRepMax / kg - 1) - next.min + 1e-6), range)
  const move =
    direction < 0 ? `Com este esforço ficarias abaixo de ${rangeText(range)} pela segunda vez, por isso desce para ${kgText(kg)}`
    : load === null ? `Sobram repetições acima de ${rangeText(range)}, por isso junta ${kgText(kg)} ao peso corporal`
    : `Sobram repetições acima de ${rangeText(range)}, por isso sobe para ${kgText(kg)}`
  return { kg, reps: nextReps, note: `${summary} ${move} e faz ${nextReps}.` }
}
