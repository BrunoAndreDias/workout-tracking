import { useId } from 'react'
import { blocksOf } from '../domain/splits.ts'
import type { WorkoutBlock, WorkoutPlan } from '../domain/workouts.ts'
import type { BlockState } from '../modules/block-state/index.ts'
import { PlusIcon } from './icons.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { BLOCKS_TITLE, plural, quoted, START_HERE } from './texts.ts'

interface Props {
  plan: WorkoutPlan
  selected: WorkoutBlock
  position: BlockState['position']
  titled: boolean
  onSelect: (block: WorkoutBlock) => void
  onAdd: () => void
}

export function BlocksCard({ plan, selected, position, titled, onSelect, onAdd }: Props) {
  const titleId = useId()
  const readOnly = useReadOnly()
  return (
    <section className="card workout-blocks" aria-labelledby={titled ? titleId : undefined} aria-label={titled ? undefined : BLOCKS_TITLE}>
      <header className="session-head">
        {titled ? (
          <h3 id={titleId} className="blocks-title">
            {BLOCKS_TITLE}
          </h3>
        ) : (
          <span />
        )}
        <button type="button" className="text-btn" disabled={readOnly} onClick={onAdd}>
          <PlusIcon size={16} />
          Novo bloco
        </button>
      </header>
      <ul className="block-strip">
        {blocksOf(plan).map((b) => {
          const currentWeek = position.kind === 'inBlock' && position.block.id === b.id ? position.week : null
          return (
            <li key={b.id}>
              <button type="button" className="block-card" aria-pressed={b.id === selected.id} aria-current={currentWeek !== null ? 'true' : undefined} onClick={() => onSelect(b)}>
                <span className="block-card-name">{b.name}</span>
                <span className="block-card-meta">{plural(b.weeks, 'semana', 'semanas')}</span>
                {currentWeek !== null && (
                  <>
                    <span className="track" aria-hidden="true">
                      <span className="block-progress" style={{ width: `${(currentWeek / b.weeks) * 100}%` }} />
                    </span>
                    <span className="block-card-meta">
                      Semana {currentWeek} de {b.weeks}
                    </span>
                  </>
                )}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="muted blocks-note">Só contam as semanas com treino. Uma semana sem treino não avança o bloco.</p>
      {!plan.start && <p className="muted blocks-note">Ainda não começaste. Usa {quoted(START_HERE)} no primeiro bloco.</p>}
    </section>
  )
}
