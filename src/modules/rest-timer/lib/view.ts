import type { Rest } from './after.ts'

const ENDED_FOR_MS = 4000

type RestPhase = 'counting' | 'ended' | 'gone'

interface RestView {
  readonly label: string
  readonly secondsLeft: number
  readonly fraction: number
  readonly phase: RestPhase
}

export const restClock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export const goneAt = (rest: Rest): number => rest.endsAt + ENDED_FOR_MS

export function restView(rest: Rest, now: number): RestView {
  const left = rest.endsAt - now
  if (left <= 0) return { label: 'Vai!', secondsLeft: 0, fraction: 0, phase: now < goneAt(rest) ? 'ended' : 'gone' }
  const secondsLeft = Math.ceil(left / 1000)
  return { label: restClock(secondsLeft), secondsLeft, fraction: Math.min(1, left / rest.total), phase: 'counting' }
}

export function nextChangeAt(rest: Rest, now: number): number | null {
  const left = rest.endsAt - now
  if (left > 0) return rest.endsAt - (Math.ceil(left / 1000) - 1) * 1000
  return now < goneAt(rest) ? goneAt(rest) : null
}

export function nudge(rest: Rest, seconds: number, now: number): Rest | null {
  const ms = seconds * 1000
  const endsAt = rest.endsAt + ms
  return endsAt <= now ? null : { ...rest, endsAt, total: rest.total + ms }
}
