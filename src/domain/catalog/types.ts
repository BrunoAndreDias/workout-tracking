export const MUSCLES = ['chest', 'back', 'shoulders', 'quadriceps', 'hamstrings', 'biceps', 'triceps', 'forearms', 'abs', 'glutes', 'calves'] as const

export type Muscle = (typeof MUSCLES)[number]

type Pattern =
  | 'horizontal_push'
  | 'horizontal_pull'
  | 'vertical_push'
  | 'vertical_pull'
  | 'elbow_flexion'
  | 'elbow_extension'
  | 'quad_dominant'
  | 'hip_hamstring_dominant'
  | 'calves_accessories'
  | 'core'

export interface CatalogEntry {
  readonly id: string
  readonly name: string
  readonly muscle: Muscle
  readonly primary: readonly Muscle[]
  readonly pattern: Pattern
  readonly kind: 'compound' | 'isolation'
}
