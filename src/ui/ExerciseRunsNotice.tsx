import { useState } from 'react'
import { isExerciseId, newId } from '../domain/ids.ts'
import type { ExerciseId, IsoDate, WorkoutDayId, WorkoutPlanId } from '../domain/types.ts'
import { knownNames } from '../domain/workouts.ts'
import { daysOf } from '../domain/splits.ts'
import type { WorkoutBlock } from '../domain/workouts.ts'
import { RUN_EXTENSION } from '../modules/block-state/index.ts'
import type { DueRun, PainState } from '../modules/block-state/index.ts'
import { ExercisePicker } from './ExercisePicker.tsx'
import { swapOf, weeksDone } from './texts.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  planId: WorkoutPlanId
  block: WorkoutBlock
  due: readonly DueRun[]
  pains: readonly PainState[]
  today: IsoDate
}

interface Swapping {
  readonly exerciseId: ExerciseId
  readonly dayIds: readonly WorkoutDayId[]
}

export function ExerciseRunsNotice({ planId, block, due, pains, today }: Props) {
  const { state: { exercises }, dispatch } = useWorkouts()
  const [swapping, setSwapping] = useState<Swapping | null>(null)
  const readOnly = useReadOnly()
  const painRows = pains.flatMap(({ exerciseId, review }) => (review ? [{ exerciseId, ...review }] : []))
  if (due.length === 0 && painRows.length === 0) return null
  const nameOf = knownNames(exercises)
  const blockId = block.id
  const runDays = (run: Swapping) => daysOf(block).filter((d) => run.dayIds.includes(d.id))
  const extend = (run: DueRun) => dispatch({ type: 'extendExerciseRun', planId, blockId, exerciseId: run.exerciseId, ...run.extended, today })
  const swap = (run: Swapping, name: string) => dispatch({ type: 'swapExerciseRun', planId, blockId, exerciseId: run.exerciseId, name, newExerciseId: newId(isExerciseId), today })

  return (
    <section className="block-notice" aria-label="Exercícios a rever">
      <p className="block-notice-title">Exercícios a rever</p>
      <ul className="run-list">
        {due.map((run) => {
          const name = nameOf(run.exerciseId)
          return (
            <li key={run.exerciseId} className="run-row">
              <span>
                {name} · {weeksDone(run.done)}
              </span>
              <span className="run-actions">
                <button type="button" className="secondary" aria-label={swapOf(name)} disabled={readOnly} onClick={() => setSwapping(run)}>
                  Trocar
                </button>
                <button type="button" className="secondary" aria-label={`Mais ${RUN_EXTENSION} semanas de ${name}`} disabled={readOnly} onClick={() => extend(run)}>
                  Mais {RUN_EXTENSION} semanas
                </button>
              </span>
            </li>
          )
        })}
        {painRows.map((row) => {
          const name = nameOf(row.exerciseId)
          return (
            <li key={`pain ${row.exerciseId}`} className="run-row">
              <span>{name} · Dor em 2 treinos seguidos</span>
              <span className="run-actions">
                <button type="button" className="secondary" aria-label={swapOf(name)} disabled={readOnly} onClick={() => setSwapping(row)}>
                  Trocar
                </button>
                {row.canLower && (
                  <button type="button" className="secondary" aria-label={`Baixar carga de ${name}`} disabled={readOnly} onClick={() => dispatch({ type: 'lowerLoadAfterPain', sessionId: row.sessionId, exerciseId: row.exerciseId })}>
                    Baixar carga
                  </button>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {swapping && (
        <ExercisePicker
          eyebrow={swapOf(nameOf(swapping.exerciseId))}
          current={nameOf(swapping.exerciseId)}
          exercises={exercises}
          taken={runDays(swapping).flatMap((d) => d.exercises.map((p) => nameOf(p.exerciseId)))}
          onPick={(name) => swap(swapping, name)}
          onClose={() => setSwapping(null)}
        />
      )}
    </section>
  )
}
