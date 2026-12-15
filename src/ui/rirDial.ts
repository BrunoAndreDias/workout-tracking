export type DialChoice = number | 'clear'

export const DIAL_RADIUS = 84
const DIAL_EDGE = DIAL_RADIUS + 22 + 8
const DEAD_ZONE = 14
const SWEEP_START = 225
const SWEEP = 270
const CLEAR_ANGLE = 180

const angleGap = (a: number, b: number) => {
  const gap = Math.abs(a - b) % 360
  return gap > 180 ? 360 - gap : gap
}

export const dialAngle = (place: number | 'clear', count: number): number =>
  place === 'clear' ? CLEAR_ANGLE : (SWEEP_START + (place * SWEEP) / (count - 1)) % 360

export function dialChoice(dx: number, dy: number, rirs: readonly number[]): DialChoice | null {
  if (Math.hypot(dx, dy) < DEAD_ZONE) return null
  const angle = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360
  const gap = (place: number | 'clear') => angleGap(angle, dialAngle(place, rirs.length))
  const nearest = rirs.reduce((best, _, i) => (gap(i) < gap(best) ? i : best), 0)
  return gap('clear') < gap(nearest) ? 'clear' : rirs[nearest]
}

const MIN_HOLD_MS = 200
const FLICK_PX_PER_MS = 1
const STILL_BEFORE_RELEASE_MS = 80

export interface Motion {
  readonly pressedAt: number
  readonly fastAt: number | null
}

export const isFast = (distance: number, ms: number): boolean => distance / Math.max(ms, 1) > FLICK_PX_PER_MS

export const isFlick = (motion: Motion, releasedAt: number): boolean =>
  releasedAt - motion.pressedAt < MIN_HOLD_MS || (motion.fastAt !== null && releasedAt - motion.fastAt < STILL_BEFORE_RELEASE_MS)

const clamp = (n: number, low: number, high: number) => (high < low ? (low + high) / 2 : Math.min(Math.max(n, low), high))

export const dialCentre = (x: number, y: number, width: number, height: number): { readonly x: number; readonly y: number } => ({
  x: clamp(x, DIAL_EDGE, width - DIAL_EDGE),
  y: clamp(y, DIAL_EDGE, height - DIAL_EDGE),
})
