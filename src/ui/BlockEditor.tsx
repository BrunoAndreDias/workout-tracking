import { useState } from 'react'
import type { Dispatch } from 'react'
import { blocksOf, daysOf, LIGHT_RIR_EXTRA } from '../domain/splits.ts'
import type { IsoDate } from '../domain/types.ts'
import { blockExercises } from '../domain/blocks.ts'
import type { WorkoutBlock, WorkoutPlan, WorkoutSession, WorkoutState } from '../domain/workouts.ts'
import type { WorkoutAction } from '../domain/workoutReducer.ts'
import { BlockMuscles } from './BlockMuscles.tsx'
import { CountField } from './CountField.tsx'
import { DayEditor } from './DayEditor.tsx'
import { InlineName } from './InlineName.tsx'
import { SESSIONS_STAY } from './texts.ts'
import { useReadOnly } from './readOnlyContext.ts'

interface BlockProps {
  plan: WorkoutPlan
  block: WorkoutBlock
  currentWeek: number | null
  today: IsoDate
  exercises: WorkoutState['exercises']
  sessions: readonly WorkoutSession[]
  dispatch: Dispatch<WorkoutAction>
}

export function BlockEditor({ plan, block, currentWeek, today, exercises, sessions, dispatch }: BlockProps) {
  const [dayIndex, setDayIndex] = useState(0)
  const readOnly = useReadOnly()
  const planId = plan.id
  const blockId = block.id
  const blocks = blocksOf(plan)
  const index = blocks.indexOf(block)
  const before = index > 0 ? new Set(blockExercises(blocks[index - 1])) : null
  const days = daysOf(block)
  const day = days[dayIndex] ?? days[0]
  const startHere = () => {
    if (plan.start && !window.confirm(`Recomeçar o ciclo no ${block.name} esta semana?`)) return
    dispatch({ type: 'setCycleStart', planId, blockId, since: today })
  }

  return (
    <>
      <section className="card workout-block" aria-labelledby="bloco-selecionado">
        <header className="session-head">
          <h3 id="bloco-selecionado" className="session-title">
            <InlineName name={block.name} label="Nome do bloco" onRename={(name) => dispatch({ type: 'renameBlock', planId, blockId, name })} />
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
              required
              min={1}
              label={`Semanas de ${block.name}`}
              onCommit={(weeks) => dispatch({ type: 'setBlockWeeks', planId, blockId, weeks })}
            />
          </label>
          <button type="button" className="secondary" disabled={readOnly} onClick={startHere}>
            Começar aqui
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
            <button key={d.id} type="button" className="tab" aria-current={d.id === day.id ? 'page' : undefined} onClick={() => setDayIndex(i)}>
              {d.name}
            </button>
          ))}
        </nav>
      </div>
      <DayEditor key={day.id} planId={planId} blockId={blockId} day={day} before={before} exercises={exercises} runs={currentWeek === null ? null : { sessions, week: currentWeek }} today={today} dispatch={dispatch} />
      <BlockMuscles days={days} exercises={exercises} />
    </>
  )
}
