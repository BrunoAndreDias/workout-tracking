import { useMemo, useState } from 'react'
import type { SwapOrder } from '../domain/exerciseCatalog.ts'
import { isExerciseId, newId } from '../domain/ids.ts'
import type { ExerciseId, IsoDate, WorkoutDayId, WorkoutPlanId } from '../domain/types.ts'
import { knownNames } from '../domain/workouts.ts'
import { daysOf } from '../domain/splits.ts'
import type { WorkoutBlock } from '../domain/workouts.ts'
import { painStates } from '../modules/block-state/index.ts'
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

interface Swapping {
  readonly exerciseId: ExerciseId
  readonly dayIds: readonly WorkoutDayId[]
  readonly order: SwapOrder
}

export function ExerciseRunsNotice({ planId, block, due, today }: Props) {
  const { state: { exercises, sessions }, dispatch } = useWorkouts()
  const [swapping, setSwapping] = useState<Swapping | null>(null)
  const readOnly = useReadOnly()
  const pains = useMemo(() => painStates(block, sessions, today), [block, sessions, today])
  const painRows = pains.flatMap(({ exerciseId, review }) => (review ? [{ exerciseId, ...review }] : []))
  if (due.length === 0 && painRows.length === 0) return null
  const nameOf = knownNames(exercises)
  const blockId = block.id
  const runDays = (run: Swapping) => daysOf(block).filter((d) => run.dayIds.includes(d.id))
  const keep = (run: DueRun) => dispatch({ type: 'keepExerciseRun', planId, blockId, exerciseId: run.exerciseId, today })
  const swap = (run: Swapping, name: string) => dispatch({ type: 'swapExerciseRun', planId, blockId, exerciseId: run.exerciseId, name, newExerciseId: newId(isExerciseId), today })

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
                  <button type="button" className="secondary" aria-label={swapOf(name)} disabled={readOnly} onClick={() => setSwapping({ ...run, order: 'otherAngle' })}>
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
        {painRows.map((row) => {
          const name = nameOf(row.exerciseId)
          return (
            <li key={`pain ${row.exerciseId}`} className="run-row">
              <span className="run-why">
                <span>
                  {name} · Dor em 2 treinos seguidos
                </span>
              </span>
              <span className="run-actions">
                <button type="button" className="secondary" aria-label={`${swapOf(name)} pela dor`} disabled={readOnly} onClick={() => setSwapping({ ...row, order: 'sameMovement' })}>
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
          order={swapping.order}
          exercises={exercises}
          taken={runDays(swapping).flatMap((d) => d.exercises.map((p) => nameOf(p.exerciseId)))}
          onPick={(name) => swap(swapping, name)}
          onClose={() => setSwapping(null)}
        />
      )}
    </section>
  )
}
