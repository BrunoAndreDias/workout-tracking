import { useId } from 'react'
import { DONE } from '../domain/outcome.ts'
import { blocksOf, daysOf, LIGHT_RIR_EXTRA } from '../domain/splits.ts'
import { blockExercises } from '../domain/exerciseRuns.ts'
import type { IsoDate } from '../domain/types.ts'
import { MAX_BLOCK_WEEKS } from '../domain/workouts.ts'
import type { WorkoutBlock, WorkoutPlan } from '../domain/workouts.ts'
import type { RunState } from '../modules/block-state/index.ts'
import { BlockMuscles } from './BlockMuscles.tsx'
import { CountField } from './CountField.tsx'
import { DayEditor } from './DayEditor.tsx'
import { InlineName } from './InlineName.tsx'
import { SESSIONS_STAY, START_HERE } from './texts.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface BlockProps {
  plan: WorkoutPlan
  block: WorkoutBlock
  runs: readonly RunState[] | null
  today: IsoDate
  dayIndex: number
  onDayChange: (index: number) => void
}

export function BlockEditor({ plan, block, runs, today, dayIndex, onDayChange }: BlockProps) {
  const { state: { exercises }, dispatch } = useWorkouts()
  const titleId = useId()
  const readOnly = useReadOnly()
  const planId = plan.id
  const blockId = block.id
  const blocks = blocksOf(plan)
  const index = blocks.indexOf(block)
  const before = index > 0 ? new Set(blockExercises(blocks[index - 1])) : null
  const days = daysOf(block)
  const startHere = () => {
    if (plan.start && !window.confirm(`Recomeçar o ciclo no ${block.name} esta semana?`)) return
    dispatch({ type: 'setCycleStart', planId, blockId, since: today })
  }

  return (
    <>
      <section className="card workout-block" aria-labelledby={titleId}>
        <header className="session-head">
          <h3 id={titleId} className="session-title">
            <InlineName
              name={block.name}
              label="Nome do bloco"
              onRename={(name) => {
                dispatch({ type: 'renameBlock', planId, blockId, name })
                return DONE
              }}
            />
          </h3>
          {blocks.length > 1 && (
            <button
              type="button"
              className="link-btn danger"
              disabled={readOnly}
              onClick={() => {
                if (window.confirm(`Remover o ${block.name} e os seus dias? ${SESSIONS_STAY}`)) dispatch({ type: 'removeBlock', planId, blockId })
              }}
            >
              Remover bloco
            </button>
          )}
        </header>
        <div className="block-fields">
          <label className="block-field">
            <span className="field-label">Semanas</span>
            <CountField
              value={block.weeks}
              placeholder={null}
              required
              decimal={false}
              min={1}
              max={MAX_BLOCK_WEEKS}
              label={`Semanas de ${block.name}`}
              onCommit={(weeks) => dispatch({ type: 'setBlockWeeks', planId, blockId, weeks })}
            />
          </label>
          <button type="button" className="secondary" disabled={readOnly} onClick={startHere}>
            {START_HERE}
          </button>
        </div>
        <label className="block-light">
          <input type="checkbox" disabled={readOnly} checked={block.light} onChange={(e) => dispatch({ type: 'setBlockLight', planId, blockId, light: e.target.checked })} />
          <span>
            Semana leve <span className="hint">mais {LIGHT_RIR_EXTRA} RIR em cada exercício, para descarregar</span>
          </span>
        </label>
      </section>

      <div className="plan-bar">
        <nav className="tabs" aria-label={`Dias de ${block.name}`}>
          {days.map((d, i) => (
            <button key={d.id} type="button" className="tab" aria-current={i === dayIndex ? 'page' : undefined} onClick={() => onDayChange(i)}>
              {d.name}
            </button>
          ))}
        </nav>
      </div>
      {days.map((d, i) => i === dayIndex && <DayEditor key={d.id} planId={planId} block={block} day={d} before={before} runs={runs} today={today} />)}
      <BlockMuscles days={days} exercises={exercises} />
    </>
  )
}
