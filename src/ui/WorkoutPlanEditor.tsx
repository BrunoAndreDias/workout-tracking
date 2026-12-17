import { useId, useState } from 'react'
import { isWorkoutBlockId, newId } from '../domain/ids.ts'
import { blocksOf, SPLITS } from '../domain/splits.ts'
import type { IsoDate, WorkoutBlockId, WorkoutPlanId } from '../domain/types.ts'
import type { WorkoutAction } from '../modules/page-data/pageData.ts'
import { blockState, painStates } from '../modules/block-state/index.ts'
import { BlockEditor } from './BlockEditor.tsx'
import { splitDayNames } from './format.ts'
import { confirmRemoval, removePlanQuestion } from './removals.ts'
import { plural, quoted, START_HERE } from './texts.ts'
import { NewPlan } from './NewPlan.tsx'
import { PlanTitle } from './PlanTitle.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'
import { PlusIcon } from './icons.tsx'

interface Props {
  today: IsoDate
}

export function WorkoutPlanEditor({ today }: Props) {
  const { state, dispatch } = useWorkouts()
  const titleId = useId()
  const [selectedId, setSelectedId] = useState<WorkoutBlockId | null>(null)
  const [selectedDay, setSelectedDay] = useState<{ planId: WorkoutPlanId; index: number } | null>(null)
  const [creating, setCreating] = useState(false)
  const readOnly = useReadOnly()
  const plan = state.plans.find((p) => p.id === state.activePlanId)
  const create = (action: WorkoutAction) => {
    dispatch(action)
    setCreating(false)
  }

  if (!plan) return <NewPlan count={state.plans.length} today={today} onCreate={create} onCancel={null} />

  const planId = plan.id
  const { block: current, position, runs } = blockState(plan, state.sessions, today)
  const pains = painStates(current, state.sessions, today)
  const blocks = blocksOf(plan)
  const block = blocks.find((b) => b.id === selectedId) ?? current
  const dayIndex = selectedDay?.planId === planId ? selectedDay.index : 0
  const addBlock = () => {
    const blockId = newId(isWorkoutBlockId)
    dispatch({ type: 'addBlock', planId, blockId, copyOf: block.id })
    setSelectedId(blockId)
  }

  return (
    <>
      <div className="plan-bar">
        <nav className="tabs" aria-label="Planos de treino">
          {state.plans.map((p) => (
            <button
              key={p.id}
              type="button"
              className="tab"
              aria-current={p.id === planId && !creating ? 'page' : undefined}
              onClick={() => {
                setCreating(false)
                dispatch({ type: 'activatePlan', planId: p.id })
              }}
            >
              {p.name}
            </button>
          ))}
          <button type="button" className="tab tab-add" aria-current={creating ? 'page' : undefined} disabled={readOnly} onClick={() => setCreating(true)}>
            <PlusIcon size={16} />
            Novo plano
          </button>
        </nav>
      </div>

      {creating ? (
        <NewPlan count={state.plans.length} today={today} onCreate={create} onCancel={() => setCreating(false)} />
      ) : (
        <>
          <div className="plan-head">
            <PlanTitle
              name={plan.name}
              onRename={(name) => dispatch({ type: 'renamePlan', planId, name })}
              onDelete={() => {
                if (confirmRemoval(removePlanQuestion(plan.name))) dispatch({ type: 'deletePlan', planId })
              }}
            />
            <p className="muted workout-plan-note">
              {SPLITS[plan.split].label}: {splitDayNames(plan.split)}. O plano ativo é o que aparece ao começar um treino.
            </p>
          </div>

          <section className="card workout-blocks" aria-labelledby={titleId}>
            <header className="session-head">
              <h3 id={titleId} className="blocks-title">
                Blocos
              </h3>
              <button type="button" className="text-btn" disabled={readOnly} onClick={addBlock}>
                <PlusIcon size={16} />
                Novo bloco
              </button>
            </header>
            <ul className="block-strip">
              {blocks.map((b) => {
                const currentWeek = position.kind === 'inBlock' && position.block.id === b.id ? position.week : null
                return (
                  <li key={b.id}>
                    <button type="button" className="block-card" aria-pressed={b.id === block.id} aria-current={currentWeek !== null ? 'true' : undefined} onClick={() => setSelectedId(b.id)}>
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

          <BlockEditor key={block.id} plan={plan} block={block} runs={block.id === current.id ? runs : null} pains={block.id === current.id ? pains : []} today={today} dayIndex={dayIndex} onDayChange={(index) => setSelectedDay({ planId, index })} />
        </>
      )}
    </>
  )
}
