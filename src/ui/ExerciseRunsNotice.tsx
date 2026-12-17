import { useState } from 'react'
import { isExerciseId, newId } from '../domain/ids.ts'
import type { IsoDate, WorkoutPlanId } from '../domain/types.ts'
import { knownNames } from '../domain/workouts.ts'
import { daysOf } from '../domain/splits.ts'
import type { WorkoutBlock } from '../domain/workouts.ts'
import type { DueRun } from '../modules/block-state/index.ts'
import { ExercisePicker } from './ExercisePicker.tsx'
import { PRINCIPAL_STALLED, reviewText, swapOf } from './texts.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  planId: WorkoutPlanId
  block: WorkoutBlock
  due: readonly DueRun[]
  today: IsoDate
}

export function ExerciseRunsNotice({ planId, block, due, today }: Props) {
  const { state: { exercises }, dispatch } = useWorkouts()
  const [swapping, setSwapping] = useState<DueRun | null>(null)
  const readOnly = useReadOnly()
  if (due.length === 0) return null
  const nameOf = knownNames(exercises)
  const blockId = block.id
  const runDays = (run: DueRun) => daysOf(block).filter((d) => run.dayIds.includes(d.id))
  const keep = (run: DueRun) => dispatch({ type: 'keepExerciseRun', planId, blockId, exerciseId: run.exerciseId, today })
  const swap = (run: DueRun, name: string) => dispatch({ type: 'swapExerciseRun', planId, blockId, exerciseId: run.exerciseId, name, newExerciseId: newId(isExerciseId), today })

  return (
    <section className="block-notice" aria-label="Exercícios a rever">
      <p className="block-notice-title">Exercícios a rever</p>
      <ul className="run-list">
        {due.map((run) => {
          const name = nameOf(run.exerciseId)
          return (
            <li key={run.exerciseId} className="run-row">
              <span className="run-why">
                <span>
                  {name} · {reviewText(run.review, run.done)}
                </span>
                {run.principal && <span className="muted run-hint">{PRINCIPAL_STALLED}</span>}
              </span>
              <span className="run-actions">
                {!run.principal && (
                  <button type="button" className="secondary" aria-label={swapOf(name)} disabled={readOnly} onClick={() => setSwapping(run)}>
                    Trocar
                  </button>
                )}
                <button type="button" className="secondary" aria-label={`Manter ${name}`} disabled={readOnly} onClick={() => keep(run)}>
                  Manter
                </button>
              </span>
            </li>
          )
        })}
      </ul>
      {swapping && (
        <ExercisePicker
          eyebrow={swapOf(nameOf(swapping.exerciseId))}
          current={nameOf(swapping.exerciseId)}
          order="otherAngle"
          exercises={exercises}
          taken={runDays(swapping).flatMap((d) => d.exercises.map((p) => nameOf(p.exerciseId)))}
          onPick={(name) => swap(swapping, name)}
          onClose={() => setSwapping(null)}
        />
      )}
    </section>
  )
}
