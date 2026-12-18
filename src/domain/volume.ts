import type { MuscleGroup } from './anatomy.ts'
import type { MuscleVolume } from './muscles.ts'

export const REFERENCE_RANGE = { low: 10, high: 20 } as const

export type VolumeZone = 'below' | 'within' | 'above'

export function volumeZone(sets: number): VolumeZone | null {
  if (sets === 0) return null
  if (sets < REFERENCE_RANGE.low) return 'below'
  return sets > REFERENCE_RANGE.high ? 'above' : 'within'
}

export interface VolumeSummary {
  readonly below: number
  readonly above: number
  readonly trained: number
}

export function volumeSummary(muscles: readonly MuscleVolume[]): VolumeSummary {
  const zones = muscles.map((m) => volumeZone(m.sets))
  return { below: zones.filter((z) => z === 'below').length, above: zones.filter((z) => z === 'above').length, trained: zones.filter((z) => z !== null).length }
}

export const rankedVolumes = (muscles: readonly MuscleVolume[]): MuscleVolume[] => muscles.filter((m) => m.sets > 0).toSorted((a, b) => b.sets - a.sets)

const PAIRS: readonly (readonly [MuscleGroup, MuscleGroup])[] = [
  ['chest', 'back'],
  ['quadriceps', 'hamstrings'],
  ['biceps', 'triceps'],
]

const PAIR_RATIO = 1.5

export type VolumeNote =
  | { readonly kind: 'untrained' | 'below' | 'above'; readonly muscles: readonly MuscleVolume[] }
  | { readonly kind: 'uneven'; readonly more: MuscleVolume; readonly less: MuscleVolume; readonly ratio: number }

export function volumeNotes(muscles: readonly MuscleVolume[]): VolumeNote[] {
  const notes: VolumeNote[] = []
  const add = (kind: 'untrained' | 'below' | 'above', of: (m: MuscleVolume) => boolean) => {
    const found = muscles.filter(of)
    if (found.length > 0) notes.push({ kind, muscles: found })
  }
  add('untrained', (m) => m.sets === 0)
  add('below', (m) => volumeZone(m.sets) === 'below')
  add('above', (m) => volumeZone(m.sets) === 'above')
  for (const [a, b] of PAIRS) {
    const [x, y] = [muscles.find((m) => m.muscle === a), muscles.find((m) => m.muscle === b)]
    if (!x?.sets || !y?.sets) continue
    const [more, less] = x.sets >= y.sets ? [x, y] : [y, x]
    const ratio = more.sets / less.sets
    if (ratio >= PAIR_RATIO) notes.push({ kind: 'uneven', more, less, ratio })
  }
  return notes
}
