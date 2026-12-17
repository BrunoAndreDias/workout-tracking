import { useState } from 'react'
import { missingAt } from '../modules/equipment/equipment.ts'
import { MUSCLE_GROUP_LABEL } from '../domain/anatomy.ts'
import { dayMuscleSets } from '../domain/muscles.ts'
import type { DayMuscle } from '../domain/muscles.ts'
import { isExerciseId, newId } from '../domain/ids.ts'
import { isRole, ROLE_LABEL } from '../domain/splits.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId, WorkoutPlanId } from '../domain/types.ts'
import { MAX_TYPED } from '../domain/numbers.ts'
import { MAX_BLOCK_WEEKS, knownNames, ROLES } from '../domain/workouts.ts'
import type { PlannedCardio, WorkoutBlock, WorkoutDay } from '../domain/workouts.ts'
import { cardioRows } from '../domain/cardioRows.ts'
import type { DayAddress } from '../modules/workout-plan/planChange.ts'
import type { PainState, RunState } from '../modules/block-state/index.ts'
import { AddChoice } from './AddChoice.tsx'
import { CountField } from './CountField.tsx'
import { useEquipment } from './equipmentContext.ts'
import { ExercisePicker } from './ExercisePicker.tsx'
import { materialText } from './format.ts'
import { MissingLine } from './MissingLine.tsx'
import { CaretIcon, CloseIcon, SwapIcon } from './icons.tsx'
import { RangeField } from './RangeField.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { confirmRemoval, removePlannedQuestion } from './removals.ts'
import { CARDIO, CARDIO_MINUTES, EXERCISE, midSentence, reviewText, setCount, swapOf } from './texts.ts'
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

function CardioRow({ cardio, at, dayName }: { cardio: PlannedCardio; at: DayAddress; dayName: string }) {
  const { dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  return (
    <li className="planned planned-cardio">
      <span className="planned-main">
        <span className="planned-name">{CARDIO}</span>
      </span>
      <span className="planned-fields">
        <CountField placeholder={null} value={cardio.minutes} required decimal={false} label={CARDIO_MINUTES} min={1} max={MAX_TYPED} onCommit={(minutes) => dispatch({ type: 'setPlannedCardio', ...at, minutes })} />
        <span className="unit">min</span>
      </span>
      <button type="button" className="icon-btn" aria-label={`Remover cardio de ${dayName}`} disabled={readOnly} onClick={() => dispatch({ type: 'removePlannedCardio', ...at })}>
        <CloseIcon size={16} />
      </button>
    </li>
  )
}

export function DayEditor({ planId, block, day, before, runs, pains, today }: DayProps) {
  const { state: { exercises }, dispatch } = useWorkouts()
  const [picking, setPicking] = useState<{ swapping: ExerciseId | null } | null>(null)
  const { state: equipment } = useEquipment()
  const readOnly = useReadOnly()
  const dayId: WorkoutDayId = day.id
  const blockId: WorkoutBlockId = block.id
  const nameOf = knownNames(exercises)
  const muscles = dayMuscleSets(day, nameOf)
  const onPick = (name: string) => {
    const swapping = picking?.swapping ?? null
    if (swapping === null) dispatch({ type: 'addPlannedExercise', planId, blockId, dayId, name, newExerciseId: newId(isExerciseId), today })
    else dispatch({ type: 'swapPlannedExercise', planId, blockId, dayId, exerciseId: swapping, name, newExerciseId: newId(isExerciseId), today })
  }

  return (
    <section className={muscles.length > 0 ? 'card workout-day day-trains' : 'card workout-day'} aria-label={day.name}>
      {muscles.length > 0 && <DayMuscles day={day.name} muscles={muscles} />}
      <div className="day-planned">
        {day.exercises.length === 0 && !day.cardio && <p className="muted workout-empty">Sem exercícios. Adiciona o primeiro abaixo.</p>}
        <ul className="planned-list">
          {cardioRows(day.exercises, day.cardio).map((row) => {
            if (row.kind === 'cardio') return <CardioRow key="cardio" cardio={row.cardio} at={{ planId, blockId, dayId }} dayName={day.name} />
            const p = row.exercise
            const name = nameOf(p.exerciseId)
            const run = runs?.find((r) => r.exerciseId === p.exerciseId)
            const weeks = block.runs.find((r) => r.exerciseId === p.exerciseId)?.weeks ?? null
            const isNew = before !== null && !before.has(p.exerciseId)
            const missing = missingAt(equipment, name)
            const set = (change: Partial<typeof p>) => dispatch({ type: 'setPlannedExercise', planId, blockId, dayId, planned: { ...p, ...change } })
            return (
              <li key={p.exerciseId} className="planned">
                <span className="planned-main">
                  <span className="role-pick">
                    <span className="role-label">{ROLE_LABEL[p.role]}</span>
                    <span className="stepper-caret" aria-hidden="true">
                      <CaretIcon />
                    </span>
                    <select
                      aria-label={`Função de ${name}`}
                      disabled={readOnly}
                      value={p.role}
                      onChange={(e) => {
                        const role = e.target.value
                        if (isRole(role)) set({ role })
                      }}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABEL[r]}
                        </option>
                      ))}
                    </select>
                  </span>
                  <span className={isNew ? 'planned-name planned-new' : 'planned-name'}>
                    {name}
                    {isNew && ' · novo'}
                  </span>
                  {missing.length > 0 && <MissingLine as="span" material={materialText(equipment, missing)} />}
                  {run && <RunLine run={run} />}
                  {pains.some((pain) => pain.exerciseId === p.exerciseId) && <span className="pain-flag">Dor</span>}
                </span>
                <span className="planned-fields">
                  <CountField placeholder={null} value={p.sets} required decimal={false} label={`Séries de ${name}`} min={1} max={MAX_TYPED} onCommit={(sets) => set({ sets })} />
                  <span className="unit">×</span>
                  <RangeField value={p.reps} label={`Repetições de ${name}`} onCommit={(reps) => set({ reps })} />
                  <span className="unit">reps</span>
                  <CountField
                    value={weeks}
                    required={false}
                    decimal={false}
                    min={1}
                    max={MAX_BLOCK_WEEKS}
                    placeholder="∞"
                    label={`Semanas de ${name}`}
                    onCommit={(next) => dispatch({ type: 'setExerciseRunWeeks', planId, blockId, exerciseId: p.exerciseId, weeks: next })}
                  />
                  <span className="unit">semanas até rever</span>
                </span>
                <button type="button" className="icon-btn planned-swap" aria-label={swapOf(name)} disabled={readOnly} onClick={() => setPicking({ swapping: p.exerciseId })}>
                  <SwapIcon />
                </button>
                <button type="button" className="icon-btn" aria-label={`Remover ${name} de ${day.name}`} disabled={readOnly} onClick={() => confirmRemoval(removePlannedQuestion(name, day, run)) && dispatch({ type: 'removePlannedExercise', planId, blockId, dayId, exerciseId: p.exerciseId })}>
                  <CloseIcon size={16} />
                </button>
              </li>
            )
          })}
        </ul>
        <AddChoice
          choices={[
            { label: EXERCISE, onPick: () => setPicking({ swapping: null }) },
            ...(day.cardio ? [] : [{ label: CARDIO, onPick: () => dispatch({ type: 'addPlannedCardio', planId, blockId, dayId }) }]),
          ]}
        />
      </div>
      {picking && (
        <ExercisePicker
          eyebrow={day.name}
          current={picking.swapping === null ? null : nameOf(picking.swapping)}
          order="sameMovement"
          exercises={exercises}
          taken={day.exercises.map((p) => nameOf(p.exerciseId))}
          onPick={onPick}
          onClose={() => setPicking(null)}
        />
      )}
    </section>
  )
}
