import { mapSame } from '../../../domain/mapSame.ts'
import type { BlockOf, PlanOf, Split } from '../../../domain/workouts.ts'

export const mapBlocks = <S extends Split>(blocks: PlanOf<S>['blocks'], fn: (block: BlockOf<S>) => BlockOf<S>): PlanOf<S>['blocks'] => {
  const [first, ...rest] = blocks
  const head = fn(first)
  const tail = mapSame(rest, fn)
  return head === first && tail === rest ? blocks : [head, ...tail]
}
