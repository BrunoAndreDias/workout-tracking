import type { BlockOf, PlanOf, Split } from '../../../domain/workouts.ts'

export const mapBlocks = <S extends Split>(blocks: PlanOf<S>['blocks'], fn: (block: BlockOf<S>) => BlockOf<S>): PlanOf<S>['blocks'] => {
  const [first, ...rest] = blocks
  return [fn(first), ...rest.map(fn)]
}
