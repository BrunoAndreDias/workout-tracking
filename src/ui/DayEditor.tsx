import { useState } from 'react'
import { missingAt } from '../modules/equipment/equipment.ts'
import { MUSCLE_GROUP_LABEL } from '../domain/anatomy.ts'
import { dayMuscleSets } from '../domain/muscles.ts'
import type { DayMuscle } from '../domain/muscles.ts'
import { isExerciseId, newId } from '../domain/ids.ts'
import { decimalText, rangeText } from '../domain/numbers.ts'
import { ROLE_LABEL } from '../domain/splits.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId, WorkoutPlanId } from '../domain/types.ts'
import { knownNames } from '../domain/workouts.ts'
import type { PlannedCardio, PlannedExercise, WorkoutBlock, WorkoutDay } from '../domain/workouts.ts'
import { plannedRows } from '../modules/workout-plan/plannedSuperset.ts'
import type { PainState, RunState } from '../modules/block-state/index.ts'
import { AddChoice } from './AddChoice.tsx'
import { useEquipment } from './equipmentContext.ts'
import { ExercisePicker } from './ExercisePicker.tsx'
import { materialText } from './format.ts'
import { MissingLine } from './MissingLine.tsx'
import { ChevronIcon } from './icons.tsx'
import { CardioPanel, ExercisePanel } from './PlannedPanel.tsx'
import { CARDIO, EXERCISE, midSentence, reviewText, setCount, SUPERSET } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'

function DayMuscles({ day, muscles }: { day: string; muscles: readonly DayMuscle[] }) {
  const most = Math.max(...muscles.map((m) => m.sets))
  return (
    <aside className="day-muscle-sets" aria-label={`Músculos de ${day}`}>
      <h4 className="day-muscles-title">Músculos neste dia</h4>
      <ul className="day-muscle-rows">
        {muscles.map((m) => (
          <li key={m.muscle} className="day-muscle">
            <span className="muscle-name">{MUSCLE_GROUP_LABEL[m.muscle]}</span>
            <span className="muscle-sets">{setCount(m.sets)}</span>
            <span className="track muscle-track" aria-hidden="true">
              <span style={{ width: `${(m.sets / most) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </aside>
  )
}

interface DayProps {
  planId: WorkoutPlanId
  block: WorkoutBlock
  day: WorkoutDay
  before: ReadonlySet<ExerciseId> | null
  runs: readonly RunState[] | null
  pains: readonly PainState[]
  today: IsoDate
}

function RunLine({ run }: { run: RunState }) {
  switch (run.status) {
    case 'due':
      return <span className="missing-line">Rever: {midSentence(reviewText(run.review, run.done))}</span>
    case 'nextBlock':
      return <span className="run-line">{`exercício na semana ${run.week} · troca no próximo bloco`}</span>
    case 'running':
      return <span className="run-line">{runningText(run)}</span>
  }
}

function runningText(run: RunState): string {
  if (run.weeks === null) return `exercício na semana ${run.week} · sem limite`
  if (run.principal) return `exercício na semana ${run.week}`
  if (run.keptWeek !== null) return `exercício na semana ${run.week} · mantido: semana ${run.keptWeek} de ${run.weeks}`
  return `exercício na semana ${run.week} de ${run.weeks}`
}

function CardioRow({ cardio, onOpen }: { cardio: PlannedCardio; onOpen: () => void }) {
  return (
    <li className="planned planned-cardio">
      <button type="button" className="planned-open" aria-label="Editar cardio" onClick={onOpen}>
        <span className="planned-main">
          <span className="planned-name">{CARDIO}</span>
        </span>
        <span className="planned-figure">{cardio.minutes} min</span>
        <ChevronIcon left={false} />
      </button>
    </li>
  )
}

type Editing = { readonly kind: 'exercise'; readonly exerciseId: ExerciseId } | { readonly kind: 'cardio' }

export function DayEditor({ planId, block, day, before, runs, pains, today }: DayProps) {
  const { state: { exercises }, dispatch } = useWorkouts()
  const [picking, setPicking] = useState(false)
  const [editing, setEditing] = useState<Editing | null>(null)
  const { state: equipment } = useEquipment()
  const dayId: WorkoutDayId = day.id
  const blockId: WorkoutBlockId = block.id
  const nameOf = knownNames(exercises)
  const muscles = dayMuscleSets(day, nameOf)
  const onPick = (name: string) => dispatch({ type: 'addPlannedExercise', planId, blockId, dayId, name, newExerciseId: newId(isExerciseId), today })
  const editedExercise = editing?.kind === 'exercise' ? day.exercises.find((p) => p.exerciseId === editing.exerciseId) : undefined
  if (editing !== null && (editing.kind === 'exercise' ? editedExercise === undefined : day.cardio === undefined)) setEditing(null)

  const plannedItem = (p: PlannedExercise) => {
    const name = nameOf(p.exerciseId)
    const run = runs?.find((r) => r.exerciseId === p.exerciseId)
    const isNew = before !== null && !before.has(p.exerciseId)
    const missing = missingAt(equipment, name)
    return (
      <li key={p.exerciseId} className="planned">
        <button type="button" className="planned-open" aria-label={`Editar ${name}`} onClick={() => setEditing({ kind: 'exercise', exerciseId: p.exerciseId })}>
          <span className="planned-main">
            <span className={isNew ? 'planned-name planned-new' : 'planned-name'}>
              {name}
              {isNew && ' · novo'}
            </span>
            <span className="planned-sub">
              <span className="role-label">{ROLE_LABEL[p.role]}</span>
              {run && (
                <>
                  {' · '}
                  <RunLine run={run} />
                </>
              )}
            </span>
            {missing.length > 0 && <MissingLine as="span" material={materialText(equipment, missing)} />}
            {pains.some((pain) => pain.exerciseId === p.exerciseId) && <span className="pain-flag">Dor</span>}
          </span>
          <span className="planned-figure">{`${decimalText(p.sets)} × ${rangeText(p.reps)}`}</span>
          <ChevronIcon left={false} />
        </button>
      </li>
    )
  }

  return (
    <section className={muscles.length > 0 ? 'card workout-day day-trains' : 'card workout-day'} aria-label={day.name}>
      {muscles.length > 0 && <DayMuscles day={day.name} muscles={muscles} />}
      <div className="day-planned">
        {day.exercises.length === 0 && !day.cardio && <p className="muted workout-empty">Sem exercícios. Adiciona o primeiro abaixo.</p>}
        <ul className="planned-list">
          {plannedRows(day).map((row) => {
            if (row.kind === 'cardio') return <CardioRow key="cardio" cardio={row.cardio} onOpen={() => setEditing({ kind: 'cardio' })} />
            if (row.kind === 'exercise') return plannedItem(row.exercise)
            return (
              <li key={row.exercises[0].exerciseId} className="planned-superset">
                <p className="planned-superset-label">{SUPERSET}</p>
                <ul className="planned-list" aria-label={SUPERSET}>
                  {row.exercises.map(plannedItem)}
                </ul>
              </li>
            )
          })}
        </ul>
        <AddChoice
          choices={[
            { label: EXERCISE, onPick: () => setPicking(true) },
            ...(day.cardio ? [] : [{ label: CARDIO, onPick: () => dispatch({ type: 'addPlannedCardio', planId, blockId, dayId }) }]),
          ]}
        />
      </div>
      {picking && <ExercisePicker eyebrow={day.name} current={null} order="sameMovement" exercises={exercises} taken={day.exercises.map((p) => nameOf(p.exerciseId))} onPick={onPick} onClose={() => setPicking(false)} />}
      {editedExercise && editing?.kind === 'exercise' && <ExercisePanel planId={planId} block={block} day={day} planned={editedExercise} run={runs?.find((r) => r.exerciseId === editedExercise.exerciseId)} today={today} onSwap={(exerciseId) => setEditing({ kind: 'exercise', exerciseId })} onClose={() => setEditing(null)} />}
      {editing?.kind === 'cardio' && day.cardio && <CardioPanel planId={planId} block={block} day={day} cardio={day.cardio} onClose={() => setEditing(null)} />}
    </section>
  )
}
