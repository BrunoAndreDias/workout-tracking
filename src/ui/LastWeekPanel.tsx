import { useMemo, useState } from 'react'
import { mondayOf } from '../domain/dates.ts'
import { isExerciseId, newId } from '../domain/ids.ts'
import { decimalText } from '../domain/numbers.ts'
import { blockExercises } from '../domain/exerciseRuns.ts'
import { daysOf } from '../domain/splits.ts'
import type { ExerciseId, IsoDate } from '../domain/types.ts'
import { knownNames } from '../domain/workouts.ts'
import type { WorkoutPlan } from '../domain/workouts.ts'
import { currentBlock, earlyLightOffer, lastWeek } from '../modules/block-state/index.ts'
import type { EarlyLightOffer, LastWeekMove } from '../modules/block-state/index.ts'
import { ExercisePicker } from './ExercisePicker.tsx'
import { Panel } from './Panel.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { plural } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'

const MINUS = '−'

const signed = (by: number) => (by < 0 ? MINUS : '+')

function changeText({ kind, change }: LastWeekMove): string {
  if (kind === 'lowered') return 'carga baixada'
  const sign = kind === 'fall' ? MINUS : '+'
  switch (change.kind) {
    case 'percent':
      return `${sign}${change.by} %`
    case 'kg':
      return `${signed(change.by)}${decimalText(Math.abs(change.by))} kg`
    case 'reps':
      return `${signed(change.by)}${plural(Math.abs(change.by), 'rep', 'reps')}`
  }
}

const countsOf = (fell: number, rose: number, same: number, lowered: number): string[] => [
  ...(fell > 0 ? [fell === 1 ? '1 desceu' : `${fell} desceram`] : []),
  ...(rose > 0 ? [rose === 1 ? '1 subiu' : `${rose} subiram`] : []),
  ...(same > 0 ? [same === 1 ? '1 igual' : `${same} iguais`] : []),
  ...(lowered > 0 ? [lowered === 1 ? '1 com carga baixada' : `${lowered} com carga baixada`] : []),
]

interface LightPickerProps {
  plan: WorkoutPlan
  exerciseIds: readonly ExerciseId[]
  preticked: readonly ExerciseId[]
  offer: EarlyLightOffer
  onClose: () => void
}

function LightWeekPicker({ plan, exerciseIds, preticked, offer, onClose }: LightPickerProps) {
  const { state: { exercises }, dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  const [ticked, setTicked] = useState<ReadonlySet<ExerciseId>>(new Set(preticked))
  const nameOf = knownNames(exercises)
  const toggle = (id: ExerciseId) => setTicked((now) => (now.has(id) ? new Set([...now].filter((x) => x !== id)) : new Set([...now, id])))
  const start = () => {
    const picked = exerciseIds.filter((id) => ticked.has(id))
    dispatch({ type: 'startEarlyLightWeek', planId: plan.id, from: offer.from, exerciseIds: picked.length === exerciseIds.length ? null : picked })
    onClose()
  }
  return (
    <Panel eyebrow="Semana passada" title="Semana leve" onClose={onClose} head={null} onEscape={null}>
      <div className="panel-body plan-edit">
        <p className="muted">
          {offer.lands === 'thisWeek' ? 'Entra já esta semana.' : 'Esta semana já tem séries feitas: entra na próxima semana de treino.'} Os exercícios marcados começam com dois terços das séries e mais 2 RIR. Os outros treinam como no plano.
        </p>
        <ul className="light-pick">
          {exerciseIds.map((id) => (
            <li key={id}>
              <label className="equipment-check">
                <input type="checkbox" checked={ticked.has(id)} disabled={readOnly} onChange={() => toggle(id)} />
                {nameOf(id)}
              </label>
            </li>
          ))}
        </ul>
        <button type="button" className="primary" disabled={readOnly || ticked.size === 0} onClick={start}>
          Começar semana leve
        </button>
      </div>
    </Panel>
  )
}

interface Props {
  plan: WorkoutPlan
  today: IsoDate
}

export function LastWeekPanel({ plan, today }: Props) {
  const { state: { exercises, sessions }, dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  const [swapping, setSwapping] = useState<ExerciseId | null>(null)
  const [lightening, setLightening] = useState(false)
  const { week, block, offer } = useMemo(() => ({ week: lastWeek(plan, sessions, today), block: currentBlock(plan, sessions, today), offer: earlyLightOffer(plan, sessions, today) }), [plan, sessions, today])
  if (week.kind === 'none') return null
  const nameOf = knownNames(exercises)
  const planned = blockExercises(block)
  const fallen = week.kind === 'compared' ? week.moves.filter((m) => m.kind === 'fall').map((m) => m.exerciseId) : []
  const swap = (exerciseId: ExerciseId, name: string) => dispatch({ type: 'swapExerciseRun', planId: plan.id, blockId: block.id, exerciseId, name, newExerciseId: newId(isExerciseId), today })
  const takenOn = (exerciseId: ExerciseId) => daysOf(block).filter((d) => d.exercises.some((p) => p.exerciseId === exerciseId)).flatMap((d) => d.exercises.map((p) => nameOf(p.exerciseId)))
  const waiting = offer !== null && offer.cancel !== null
  return (
    <section className="card last-week" aria-labelledby="last-week-title">
      <h2 id="last-week-title" className="session-title">
        Semana passada
      </h2>
      {week.kind === 'light' && <p className="muted">Semana leve: sem comparação</p>}
      {week.kind === 'compared' && (
        <>
          <p className="last-week-counts">{countsOf(week.fell, week.rose, week.same, week.lowered).join(' · ') || 'Sem exercícios para comparar'}</p>
          {week.moves.length > 0 && (
            <ul className="start-rows" aria-label="Exercícios que mexeram">
              {week.moves.map((move) => {
                const name = nameOf(move.exerciseId)
                return (
                  <li key={move.exerciseId} className="start-row">
                    <span className="start-row-name">{name}</span>
                    <strong className="start-row-target">{changeText(move)}</strong>
                    {planned.includes(move.exerciseId) && (
                      <button type="button" className="secondary" aria-label={`Trocar ${name} (semana passada)`} disabled={readOnly} onClick={() => setSwapping(move.exerciseId)}>
                        Trocar
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
      {offer && waiting && (
        <div className="last-week-action">
          <p className="muted">{offer.cancel !== null && offer.cancel <= mondayOf(today) ? 'Semana leve marcada para esta semana.' : 'Semana leve marcada para a próxima semana de treino.'}</p>
          <button type="button" className="secondary" disabled={readOnly} onClick={() => offer.cancel !== null && dispatch({ type: 'cancelEarlyLightWeek', planId: plan.id, from: offer.cancel })}>
            Cancelar semana leve
          </button>
        </div>
      )}
      {offer && offer.available && (
        <div className="last-week-action">
          <button type="button" className="secondary" disabled={readOnly} onClick={() => setLightening(true)}>
            Semana leve
          </button>
        </div>
      )}
      {lightening && offer && <LightWeekPicker plan={plan} exerciseIds={blockExercises(offer.landsIn)} preticked={fallen.filter((id) => blockExercises(offer.landsIn).includes(id))} offer={offer} onClose={() => setLightening(false)} />}
      {swapping && (
        <ExercisePicker
          eyebrow={`Trocar ${nameOf(swapping)}`}
          current={nameOf(swapping)}
          order="otherAngle"
          exercises={exercises}
          taken={takenOn(swapping)}
          onPick={(name) => swap(swapping, name)}
          onClose={() => setSwapping(null)}
        />
      )}
    </section>
  )
}
