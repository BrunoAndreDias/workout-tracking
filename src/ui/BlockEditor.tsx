import { useId } from 'react'
import { DONE } from '../domain/outcome.ts'
import { blocksOf, daysOf } from '../domain/splits.ts'
import { blockExercises } from '../domain/exerciseRuns.ts'
import type { IsoDate } from '../domain/types.ts'
import { MAX_BLOCK_WEEKS } from '../domain/workouts.ts'
import type { WorkoutBlock, WorkoutPlan } from '../domain/workouts.ts'
import { blockState, naturalLightWeeks } from '../modules/block-state/index.ts'
import type { PainState, RunState } from '../modules/block-state/index.ts'
import { CountField } from './CountField.tsx'
import { DayEditor } from './DayEditor.tsx'
import { InlineName } from './InlineName.tsx'
import { LightWeeksField } from './LightWeeksField.tsx'
import { confirmRemoval, removeBlockQuestion } from './removals.ts'
import { START_HERE } from './texts.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface SettingsProps {
  plan: WorkoutPlan
  block: WorkoutBlock
  today: IsoDate
}

export function BlockSettings({ plan, block, today }: SettingsProps) {
  const { state, dispatch } = useWorkouts()
  const titleId = useId()
  const readOnly = useReadOnly()
  const planId = plan.id
  const now = blockState(plan, state.sessions, today)
  const current = now.block.id === block.id
  const lightWeeks = current ? now.lightWeeks : naturalLightWeeks(block)
  const partialWeeks = current ? now.partialLightWeeks : []
  const blockId = block.id
  const blocks = blocksOf(plan)
  const startHere = () => {
    if (plan.start && !window.confirm(`Recomeçar o ciclo no ${block.name} esta semana?`)) return
    dispatch({ type: 'setCycleStart', planId, blockId, since: today })
  }

  return (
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
              if (confirmRemoval(removeBlockQuestion(block.name))) dispatch({ type: 'removeBlock', planId, blockId })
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
      <LightWeeksField block={block} weeks={lightWeeks} partialWeeks={partialWeeks} onChange={(lightEvery) => dispatch({ type: 'setBlockLightEvery', planId, blockId, lightEvery })} />
    </section>
  )
}

interface DaysProps {
  plan: WorkoutPlan
  block: WorkoutBlock
  runs: readonly RunState[] | null
  pains: readonly PainState[]
  today: IsoDate
  dayIndex: number
  onDayChange: (index: number) => void
  pills: boolean
}

export function BlockDays({ plan, block, runs, pains, today, dayIndex, onDayChange, pills }: DaysProps) {
  const blocks = blocksOf(plan)
  const index = blocks.indexOf(block)
  const before = index > 0 ? new Set(blockExercises(blocks[index - 1])) : null
  const days = daysOf(block)
  const nav = (
    <nav className={pills ? 'day-pills' : 'tabs'} aria-label={`Dias de ${block.name}`}>
      {days.map((d, i) => (
        <button key={d.id} type="button" className={pills ? 'day-pill' : 'tab'} aria-current={i === dayIndex ? 'page' : undefined} onClick={() => onDayChange(i)}>
          {d.name}
        </button>
      ))}
    </nav>
  )

  return (
    <>
      {pills ? nav : <div className="plan-bar">{nav}</div>}
      {days.map((d, i) => i === dayIndex && <DayEditor key={d.id} planId={plan.id} block={block} day={d} before={before} runs={runs} pains={pains} today={today} />)}
    </>
  )
}
