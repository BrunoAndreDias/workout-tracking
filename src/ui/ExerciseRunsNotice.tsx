import { useMemo, useState } from 'react'
import type { SwapOrder } from '../domain/exerciseCatalog.ts'
import { isExerciseId, newId } from '../domain/ids.ts'
import type { ExerciseId, IsoDate, WorkoutBlockId, WorkoutDayId } from '../domain/types.ts'
import { knownNames } from '../domain/workouts.ts'
import { blocksOf, daysOf } from '../domain/splits.ts'
import type { WorkoutBlock, WorkoutPlan } from '../domain/workouts.ts'
import { painStates } from '../modules/block-state/index.ts'
import type { DueRun } from '../modules/block-state/index.ts'
import { ExercisePicker } from './ExercisePicker.tsx'
import { PRINCIPAL_STALLED, reviewText, swapOf } from './texts.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { useSettings } from './settingsContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  plan: WorkoutPlan
  block: WorkoutBlock
  due: readonly DueRun[]
  today: IsoDate
}

interface Swapping {
  readonly blockId: WorkoutBlockId
  readonly exerciseId: ExerciseId
  readonly dayIds: readonly WorkoutDayId[]
  readonly order: SwapOrder
}

export function ExerciseRunsNotice({ plan, block, due, today }: Props) {
  const { state: { exercises, sessions }, dispatch } = useWorkouts()
  const [swapping, setSwapping] = useState<Swapping | null>(null)
  const readOnly = useReadOnly()
  const { state: { progression } } = useSettings()
  const pains = useMemo(() => painStates(plan, sessions, today, progression.bands), [plan, sessions, today, progression.bands])
  const painRows = pains.flatMap(({ exerciseId, review }) => (review ? [{ exerciseId, ...review }] : []))
  if (due.length === 0 && painRows.length === 0) return null
  const nameOf = knownNames(exercises)
  const planId = plan.id
  const runDays = (run: Swapping) => daysOf(blocksOf(plan).find((b) => b.id === run.blockId) ?? block).filter((d) => run.dayIds.includes(d.id))
  const keep = (run: DueRun) => dispatch({ type: 'keepExerciseRun', planId, blockId: block.id, exerciseId: run.exerciseId, today })
  const swap = (run: Swapping, name: string) => dispatch({ type: 'swapExerciseRun', planId, blockId: run.blockId, exerciseId: run.exerciseId, name, newExerciseId: newId(isExerciseId), today })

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
                  <button type="button" className="secondary" aria-label={swapOf(name)} disabled={readOnly} onClick={() => setSwapping({ ...run, blockId: block.id, order: 'otherAngle' })}>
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
