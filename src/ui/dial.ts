export type DialChoice = number | 'clear'

const MIN_RADIUS = 84
const ITEM_SPACING = 54
const ITEM_REACH = 22
const SCREEN_MARGIN = 8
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

export const dialRadius = (count: number): number => {
  const step = ((SWEEP / (count - 1)) * Math.PI) / 180
  return Math.max(MIN_RADIUS, Math.ceil(ITEM_SPACING / (2 * Math.sin(step / 2))))
}

export const dialReach = (radius: number): number => radius + ITEM_REACH + SCREEN_MARGIN

export function dialChoice(dx: number, dy: number, values: readonly number[]): DialChoice | null {
  if (Math.hypot(dx, dy) < DEAD_ZONE) return null
  const angle = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360
  const gap = (place: number | 'clear') => angleGap(angle, dialAngle(place, values.length))
  const nearest = values.reduce((best, _, i) => (gap(i) < gap(best) ? i : best), 0)
  return gap('clear') < gap(nearest) ? 'clear' : values[nearest]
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

export const dialCentre = (x: number, y: number, width: number, height: number, radius: number): { readonly x: number; readonly y: number } => {
  const edge = dialReach(radius)
  return { x: clamp(x, edge, width - edge), y: clamp(y, edge, height - edge) }
}
