import type { Side } from '../domain/anatomy.ts'
import type { Region } from '../domain/catalogMuscles.ts'

export interface FigureHalf {
  readonly outline: string
  readonly regions: Partial<Record<Region, string>>
}

export const FIGURE_BOX = '0 0 120 256'
export const MIRROR = 'matrix(-1 0 0 1 120 0)'
export const SIDE_LABEL: Record<Side, string> = { front: 'Frente', back: 'Costas' }
