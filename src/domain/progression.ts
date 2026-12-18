import { MAX_TYPED, roundKg } from './numbers.ts'
import { ROLES } from './workouts.ts'
import type { RirRange, Role } from './workouts.ts'

export interface LoadBand {
  readonly from: number
  readonly step: number
}

export type RirTargets = { readonly [R in Role]: RirRange }

export interface Progression {
  readonly bands: readonly LoadBand[]
  readonly rir: RirTargets
}

export const MAX_BANDS = 6
export const STEP_MIN = 0.25
export const STEP_MAX = 20
export const RIR_SETTING_MAX = 3

export const DEFAULT_BANDS: readonly LoadBand[] = [
  { from: 0, step: 1 },
  { from: 25, step: 2.5 },
]

export type NivelId = 'beginner' | 'intermediate' | 'advanced'

interface Nivel {
  readonly id: NivelId
  readonly label: string
  readonly rir: RirTargets
}

export const INTERMEDIATE_RIR: RirTargets = {
  main: { min: 2, max: 2 },
  secondary: { min: 2, max: 2 },
  isolation: { min: 0, max: 3 },
  abs: { min: 1, max: 3 },
}

export const NIVEIS: readonly Nivel[] = [
  {
    id: 'beginner',
    label: 'Iniciante',
    rir: { main: { min: 2, max: 3 }, secondary: { min: 2, max: 3 }, isolation: { min: 0, max: 3 }, abs: { min: 1, max: 3 } },
  },
  { id: 'intermediate', label: 'Intermédio', rir: INTERMEDIATE_RIR },
  {
    id: 'advanced',
    label: 'Avançado',
    rir: { main: { min: 1, max: 2 }, secondary: { min: 1, max: 2 }, isolation: { min: 0, max: 2 }, abs: { min: 1, max: 3 } },
  },
]

export const DEFAULT_PROGRESSION: Progression = { bands: DEFAULT_BANDS, rir: INTERMEDIATE_RIR }

const sameRir = (a: RirTargets, b: RirTargets): boolean => ROLES.every((role) => a[role].min === b[role].min && a[role].max === b[role].max)

export const nivelOf = (rir: RirTargets): NivelId | null => NIVEIS.find((nivel) => sameRir(nivel.rir, rir))?.id ?? null

export const isRirSetting = (range: RirRange): boolean => Number.isInteger(range.min) && Number.isInteger(range.max) && range.min >= 0 && range.max <= RIR_SETTING_MAX && range.min <= range.max

type BandsProblem = 'empty' | 'tooMany' | 'firstNotZero' | 'notAscending' | 'step'

const isKg = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && roundKg(n) === n

export function bandsProblem(bands: readonly LoadBand[]): BandsProblem | null {
  const [first] = bands
  if (first === undefined) return 'empty'
  if (bands.length > MAX_BANDS) return 'tooMany'
  if (first.from !== 0) return 'firstNotZero'
  if (bands.some((band, i) => !isKg(band.from) || band.from > MAX_TYPED || (i > 0 && band.from <= (bands[i - 1]?.from ?? 0)))) return 'notAscending'
  if (bands.some((band) => !isKg(band.step) || band.step < STEP_MIN || band.step > STEP_MAX)) return 'step'
  return null
}

function bandAt(bands: readonly LoadBand[], load: number): LoadBand {
  const first = bands[0]
  if (first === undefined) throw new Error('A load band table is never empty')
  return bands.reduce((found, band) => (band.from <= load ? band : found), first)
}

export function steppedLoad(load: number, direction: 1 | -1, bands: readonly LoadBand[]): number | null {
  const next = roundKg(load + direction * bandAt(bands, load).step)
  return next > 0 && next <= MAX_TYPED ? next : null
}
