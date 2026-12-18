import type { BlockState } from '../modules/block-state/index.ts'
import { ChevronIcon } from './icons.tsx'
import { blockRowMeta } from './planRows.ts'
import { MUSCLES_TITLE } from './texts.ts'

interface Props {
  now: BlockState
  muscles: string
  onBlocks: () => void
  onMuscles: () => void
}

export function PlanRows({ now, muscles, onBlocks, onMuscles }: Props) {
  const { block, position } = now
  return (
    <div className="card plan-rows">
      <button type="button" className="plan-row" aria-haspopup="dialog" onClick={onBlocks}>
        <span className="plan-row-text">
          <span className="plan-row-title">{block.name}</span>
          <span className="plan-row-meta">{blockRowMeta(now)}</span>
        </span>
        {position.kind === 'inBlock' && (
          <span className="track plan-row-track" aria-hidden="true">
            <span className="block-progress" style={{ width: `${(position.week / block.weeks) * 100}%` }} />
          </span>
        )}
        <ChevronIcon left={false} />
      </button>
      <button type="button" className="plan-row" aria-haspopup="dialog" onClick={onMuscles}>
        <span className="plan-row-text">
          <span className="plan-row-title">{MUSCLES_TITLE}</span>
          <span className="plan-row-meta">{muscles}</span>
        </span>
        <ChevronIcon left={false} />
      </button>
    </div>
  )
}
