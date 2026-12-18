import { useState } from 'react'
import { isWorkoutBlockId, newId } from '../domain/ids.ts'
import { blocksOf, daysOf, SPLITS } from '../domain/splits.ts'
import type { IsoDate, WorkoutBlockId, WorkoutPlanId } from '../domain/types.ts'
import { blockMuscles } from '../domain/muscles.ts'
import { volumeSummary } from '../domain/volume.ts'
import { knownNames } from '../domain/workouts.ts'
import type { WorkoutAction } from '../modules/page-data/pageData.ts'
import { blockState, painStates } from '../modules/block-state/index.ts'
import { BlockDays, BlockSettings } from './BlockEditor.tsx'
import { BlockMuscles } from './BlockMuscles.tsx'
import { BlocksCard } from './BlocksCard.tsx'
import { splitDayNames } from './format.ts'
import { confirmRemoval, removePlanQuestion } from './removals.ts'
import { BLOCKS_TITLE, MUSCLES_TITLE } from './texts.ts'
import { NewPlan } from './NewPlan.tsx'
import { Panel } from './Panel.tsx'
import { PlanRows } from './PlanRows.tsx'
import { muscleSummaryText } from './planRows.ts'
import { PlanTitle } from './PlanTitle.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { useSidebarWidth } from './useMedia.ts'
import { useSettings } from './settingsContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'
import { PlusIcon } from './icons.tsx'

interface Props {
  today: IsoDate
}

export function WorkoutPlanEditor({ today }: Props) {
  const { state, dispatch } = useWorkouts()
  const { state: { progression } } = useSettings()
  const wide = useSidebarWidth()
  const [selectedId, setSelectedId] = useState<WorkoutBlockId | null>(null)
  const [selectedDay, setSelectedDay] = useState<{ planId: WorkoutPlanId; index: number } | null>(null)
  const [creating, setCreating] = useState(false)
  const [panel, setPanel] = useState<'blocks' | 'muscles' | null>(null)
  const readOnly = useReadOnly()
  const plan = state.plans.find((p) => p.id === state.activePlanId)
  const create = (action: WorkoutAction) => {
    dispatch(action)
    setCreating(false)
  }

  if (wide && panel !== null) setPanel(null)

  if (!plan) return <NewPlan count={state.plans.length} today={today} onCreate={create} onCancel={null} />

  const planId = plan.id
  const now = blockState(plan, state.sessions, today)
  const { block: current, position, runs } = now
  const pains = painStates(plan, state.sessions, today, progression.bands)
  const blocks = blocksOf(plan)
  const block = blocks.find((b) => b.id === selectedId) ?? current
  const dayIndex = selectedDay?.planId === planId ? selectedDay.index : 0
  const addBlock = () => {
    const blockId = newId(isWorkoutBlockId)
    dispatch({ type: 'addBlock', planId, blockId, copyOf: block.id })
    setSelectedId(blockId)
  }
  const note = `${SPLITS[plan.split].label}: ${splitDayNames(plan.split)}. O plano ativo é o que aparece ao começar um treino.`
  const blockProps = { plan, block, runs: block.id === current.id ? runs : null, pains: block.id === current.id ? pains : [], today, dayIndex, onDayChange: (index: number) => setSelectedDay({ planId, index }) }
  const title = (
    <PlanTitle
      name={plan.name}
      menu={wide ? null : { note, onNew: () => setCreating(true) }}
      onRename={(name) => dispatch({ type: 'renamePlan', planId, name })}
      onDelete={() => {
        if (confirmRemoval(removePlanQuestion(plan.name))) dispatch({ type: 'deletePlan', planId })
      }}
    />
  )
  const close = () => setPanel(null)

  return (
    <>
      {(wide || state.plans.length > 1) && (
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
      )}

      {creating ? (
        <NewPlan count={state.plans.length} today={today} onCreate={create} onCancel={() => setCreating(false)} />
      ) : (
        <>
          <div className="plan-head">
            {title}
            {wide && <p className="muted workout-plan-note">{note}</p>}
          </div>
          {wide ? (
            <BlocksCard plan={plan} selected={block} position={position} titled onSelect={(b) => setSelectedId(b.id)} onAdd={addBlock} />
          ) : (
            <PlanRows now={now} selected={block} muscles={muscleSummaryText(volumeSummary(blockMuscles(daysOf(block), knownNames(state.exercises)).muscles))} onBlocks={() => setPanel('blocks')} onMuscles={() => setPanel('muscles')} />
          )}
          {wide && <BlockSettings key={`settings-${block.id}`} plan={plan} block={block} today={today} />}
          <BlockDays key={block.id} {...blockProps} pills={!wide} />
          {wide && <BlockMuscles key={`muscles-${block.id}`} days={daysOf(block)} exercises={state.exercises} titled />}
          {!wide && panel === 'blocks' && (
            <Panel eyebrow="Plano de treino" title={BLOCKS_TITLE} onClose={close} head={null} onEscape={null}>
              <div className="panel-body plan-panel">
                <BlocksCard plan={plan} selected={block} position={position} titled={false} onSelect={(b) => setSelectedId(b.id)} onAdd={addBlock} />
                <BlockSettings key={block.id} plan={plan} block={block} today={today} />
              </div>
            </Panel>
          )}
          {!wide && panel === 'muscles' && (
            <Panel eyebrow="Plano de treino" title={MUSCLES_TITLE} onClose={close} head={null} onEscape={null}>
              <div className="panel-body plan-panel">
                <BlockMuscles key={block.id} days={daysOf(block)} exercises={state.exercises} titled={false} />
              </div>
            </Panel>
          )}
        </>
      )}
    </>
  )
}
