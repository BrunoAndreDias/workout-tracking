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
  /** What the app changes or why, as one short line; empty in the plain case. */
  readonly change: string
  /** What the last session did at this load, e.g. "Última 30 kg × 6/7/8". */
  readonly last: string
}

interface Logged {
  readonly sets: readonly DoneSet[]
  readonly aimed: RirTarget
}

interface Pain {
  readonly score: number
  readonly lowerLoad: boolean
}

interface ProgressionInput {
  readonly last: Logged
  readonly before: Logged | null
  readonly next: RirTarget
  readonly range: RepRange
  readonly pain: Pain | null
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

function loadStep(load: number, direction: 1 | -1): number | null {
  const step = load < SMALL_LOAD_BELOW ? SMALL_LOAD_INCREMENT : LOAD_INCREMENT
  const next = roundKg(load + direction * step)
  return next > 0 && next <= MAX_TYPED ? next : null
}

function effortChange(previous: RirTarget, next: RirTarget): string {
  if (next.light && !previous.light) return `Semana leve: alvo RIR ${rangeText(next)}`
  if (previous.light && !next.light) return `Volta ao alvo RIR ${rangeText(next)}`
  if (previous.min === next.min && previous.max === next.max) return ''
  return `Novo alvo: RIR ${rangeText(next)}`
}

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

function fellBelow(logged: Logged | null, range: RepRange) {
  const own = logged && nextRepsOf(logged, logged.aimed)
  return own !== null && own.reps < range.min ? own : null
}

export function progress(input: ProgressionInput): Suggestion | null {
  const read = nextRepsOf(input.last, input.next)
  if (!read) return null
  const { next, range } = input
  const previous = input.last.aimed
  const { load, atLoad, hardest, reps } = read
  const last = `Última ${loadText(load)} × ${atLoad.map((s) => s.reps).join('/')}`
  const line = (...parts: string[]) => parts.filter(Boolean).join('. ')
  const retarget = effortChange(previous, next)

  const { pain } = input
  const lowered = pain !== null && pain.lowerLoad && load !== null
  const natural = reps > range.max ? 1 : reps < range.min ? -1 : 0
  const direction = lowered ? -1 : pain !== null && natural > 0 ? 0 : natural
  const stepped = direction === 0 || (load === null && direction < 0) ? null : loadStep(load ?? 0, direction)
  const lastBelow = !lowered && direction < 0 && fellBelow(input.last, range) !== null
  const twice = lastBelow && fellBelow(input.before, range)?.load === load
  const targetLowersReps = next.min > previous.min
  const heldDrop = lastBelow && !twice && !targetLowersReps ? stepped : null
  const kg = heldDrop === null ? stepped : null
  const painSaid = pain === null ? '' : `Dor ${pain.score} no último treino`
  if (kg === null) {
    const kept = clamp(reps, range)
    const repsUnchanged = atLoad.every((s) => s.reps === kept)
    const advice = repsUnchanged ? `mantém ${loadText(load)} × ${kept}` : `faz ${kept} com ${loadText(load)}`
    const cause = CAUSE[hardest.effort]
    const said = !painSaid ? (cause ? cause + advice : '') : cause ? `${painSaid}. ${cause}${advice}` : `${painSaid}: ${advice}`
    const warning = heldDrop === null ? '' : `Se o próximo treino também ficar abaixo de ${rangeText(range)}, desce para ${kgText(heldDrop)}`
    return { kg: load, reps: kept, change: line(retarget, said, warning), last }
  }
  const capacity = hardest.set.reps + (hardest.set.rir ?? previous.min)
  const oneRepMax = estimatedOneRepMax(load ?? 0, capacity)
  const nextReps = clamp(Math.floor(EPLEY_REPS * (oneRepMax / kg - 1) - next.min + 1e-6), range)
  const move =
    lowered ? `${painSaid} e escolheste baixar a carga: desce para ${kgText(kg)}`
    : direction < 0 ? `${painSaid ? `${painSaid}. ` : ''}Com este esforço ficarias abaixo de ${rangeText(range)}${twice ? ' pela segunda vez' : ''}: desce para ${kgText(kg)}`
    : load === null ? `Sobram repetições acima de ${rangeText(range)}: junta ${kgText(kg)} ao peso corporal`
    : `Sobram repetições acima de ${rangeText(range)}: sobe para ${kgText(kg)}`
  return { kg, reps: nextReps, change: line(retarget, move), last }
}
