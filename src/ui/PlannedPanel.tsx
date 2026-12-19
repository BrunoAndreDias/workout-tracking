import { useState } from 'react'
import type { ReactNode } from 'react'
import { isExerciseId, newId } from '../domain/ids.ts'
import { resolveExercise } from '../domain/names.ts'
import { MAX_TYPED } from '../domain/numbers.ts'
import { daysOf, ROLE_LABEL } from '../domain/splits.ts'
import type { ExerciseId, IsoDate, WorkoutPlanId } from '../domain/types.ts'
import { knownNames, MAX_BLOCK_WEEKS, ROLES } from '../domain/workouts.ts'
import type { PlannedCardio, PlannedExercise, WorkoutBlock, WorkoutDay } from '../domain/workouts.ts'
import type { DayAddress } from '../modules/workout-plan/planChange.ts'
import { hasNextToJoin } from '../modules/workout-plan/plannedSuperset.ts'
import type { RunState } from '../modules/block-state/index.ts'
import { CountField } from './CountField.tsx'
import { ExercisePicker } from './ExercisePicker.tsx'
import { JoinIcon, SplitIcon, SwapIcon } from './icons.tsx'
import { Panel } from './Panel.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { confirmRemoval, removePlannedQuestion } from './removals.ts'
import { RepsField } from './RepsField.tsx'
import { Stepper } from './Stepper.tsx'
import { CARDIO, CARDIO_MINUTES, JOIN_WITH_NEXT, LEAVE_SUPERSET } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Common {
  planId: WorkoutPlanId
  block: WorkoutBlock
  day: WorkoutDay
  onClose: () => void
}

function Row({ label, note, children }: { label: string; note: string | null; children: ReactNode }) {
  return (
    <div className="edit-row">
      <span className="edit-row-label">
        <span>{label}</span>
        {note && <span className="edit-row-note">{note}</span>}
      </span>
      {children}
    </div>
  )
}

export function CardioPanel({ planId, block, day, cardio, onClose }: Common & { cardio: PlannedCardio }) {
  const { dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  const at: DayAddress = { planId, blockId: block.id, dayId: day.id }
  const minutes = (next: number) => dispatch({ type: 'setPlannedCardio', ...at, minutes: next })
  return (
    <Panel eyebrow={day.name} title={CARDIO} onClose={onClose} head={null} onEscape={null}>
      <div className="panel-body plan-edit">
        <Row label="Minutos" note={null}>
          <Stepper what="minutos" canDown={cardio.minutes > 1} canUp={cardio.minutes < MAX_TYPED} onDown={() => minutes(cardio.minutes - 1)} onUp={() => minutes(cardio.minutes + 1)}>
            <CountField placeholder={null} value={cardio.minutes} required decimal={false} label={CARDIO_MINUTES} min={1} max={MAX_TYPED} onCommit={minutes} />
          </Stepper>
        </Row>
        <button
          type="button"
          className="edit-remove"
          disabled={readOnly}
          onClick={() => {
            dispatch({ type: 'removePlannedCardio', ...at })
            onClose()
          }}
        >
          Remover cardio de {day.name}
        </button>
      </div>
    </Panel>
  )
}

interface ExerciseProps extends Common {
  planned: PlannedExercise
  run: RunState | undefined
  today: IsoDate
  onSwap: (exerciseId: ExerciseId) => void
}

export function ExercisePanel({ planId, block, day, planned: p, run, today, onSwap, onClose }: ExerciseProps) {
  const { state: { exercises }, dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  const [swapping, setSwapping] = useState<'asking' | 'day' | 'all' | null>(null)
  const nameOf = knownNames(exercises)
  const name = nameOf(p.exerciseId)
  const blockId = block.id
  const dayId = day.id
  const weeks = block.runs.find((r) => r.exerciseId === p.exerciseId)?.weeks ?? null
  const set = (change: Partial<PlannedExercise>) => dispatch({ type: 'setPlannedExercise', planId, blockId, dayId, planned: { ...p, ...change } })
  const setWeeks = (next: number | null) => dispatch({ type: 'setExerciseRunWeeks', planId, blockId, exerciseId: p.exerciseId, weeks: next })
  const daysWith = daysOf(block).filter((d) => d.exercises.some((x) => x.exerciseId === p.exerciseId))
  const swap = (picked: string) => {
    const newExerciseId = newId(isExerciseId)
    const resolved = resolveExercise(exercises, picked, newExerciseId)
    const where = { planId, blockId, exerciseId: p.exerciseId, name: picked, newExerciseId, today }
    dispatch(swapping === 'all' ? { type: 'swapExerciseRun', ...where } : { type: 'swapPlannedExercise', ...where, dayId })
    if (resolved.kind === 'resolved') onSwap(resolved.id)
  }
  const firstWeeks = Math.min(block.weeks, MAX_BLOCK_WEEKS)

  return (
    <Panel eyebrow={day.name} title={name} onClose={onClose} head={null} onEscape={null}>
      <div className="panel-body plan-edit">
        <div className="role-choice" role="group" aria-label="Função">
          {ROLES.map((r) => (
            <button key={r} type="button" className="role-option" aria-pressed={p.role === r} disabled={readOnly} onClick={() => set({ role: r })}>
              {ROLE_LABEL[r]}
            </button>
          ))}
        </div>
        <Row label="Séries" note={null}>
          <Stepper what="séries" canDown={p.sets > 1} canUp={p.sets < MAX_TYPED} onDown={() => set({ sets: p.sets - 1 })} onUp={() => set({ sets: p.sets + 1 })}>
            <CountField placeholder={null} value={p.sets} required decimal={false} label={`Séries de ${name}`} min={1} max={MAX_TYPED} onCommit={(sets) => set({ sets })} />
          </Stepper>
        </Row>
        <Row label="Repetições" note="mínimo">
          <Stepper what="repetições mínimas" canDown={p.reps.min > 1} canUp={p.reps.min < p.reps.max} onDown={() => set({ reps: { ...p.reps, min: p.reps.min - 1 } })} onUp={() => set({ reps: { ...p.reps, min: p.reps.min + 1 } })}>
            <RepsField edge="min" reps={p.reps} label={`Repetições mínimo de ${name}`} onCommit={(reps) => set({ reps })} />
          </Stepper>
        </Row>
        <Row label="Repetições" note="máximo">
          <Stepper what="repetições máximas" canDown={p.reps.max > p.reps.min} canUp={p.reps.max < MAX_TYPED} onDown={() => set({ reps: { ...p.reps, max: p.reps.max - 1 } })} onUp={() => set({ reps: { ...p.reps, max: p.reps.max + 1 } })}>
            <RepsField edge="max" reps={p.reps} label={`Repetições máximo de ${name}`} onCommit={(reps) => set({ reps })} />
          </Stepper>
        </Row>
        <Row label="Semanas até rever" note="conta só semanas com treino">
          <Stepper what="semanas até rever" canDown={weeks !== null && weeks > 1} canUp={weeks === null || weeks < MAX_BLOCK_WEEKS} onDown={() => weeks !== null && setWeeks(weeks - 1)} onUp={() => setWeeks(weeks === null ? firstWeeks : weeks + 1)}>
            <CountField value={weeks} required={false} decimal={false} min={1} max={MAX_BLOCK_WEEKS} placeholder="∞" label={`Semanas de ${name}`} onCommit={setWeeks} />
          </Stepper>
        </Row>
        <div className="edit-row edit-row-end">
          <button type="button" className="edit-choice" aria-pressed={weeks === null} disabled={readOnly} onClick={() => weeks !== null && setWeeks(null)}>
            Sem limite
          </button>
        </div>
        <button type="button" className="edit-action" disabled={readOnly} onClick={() => setSwapping(daysWith.length > 1 ? 'asking' : 'day')}>
          <SwapIcon />
          Trocar exercício
        </button>
        {day.supersets?.some((s) => s.includes(p.exerciseId)) && (
          <button type="button" className="edit-action" disabled={readOnly} onClick={() => dispatch({ type: 'leavePlannedSuperset', planId, blockId, dayId, exerciseId: p.exerciseId })}>
            <SplitIcon />
            {LEAVE_SUPERSET}
          </button>
        )}
        {hasNextToJoin(day, p.exerciseId) && (
          <button type="button" className="edit-action" disabled={readOnly} onClick={() => dispatch({ type: 'joinPlannedSuperset', planId, blockId, dayId, exerciseId: p.exerciseId })}>
            <JoinIcon />
            {JOIN_WITH_NEXT}
          </button>
        )}
        {swapping === 'asking' && (
          <div className="role-choice" role="group" aria-label="Trocar em">
            <button type="button" className="role-option" disabled={readOnly} onClick={() => setSwapping('day')}>
              Só em {day.name}
            </button>
            <button type="button" className="role-option" disabled={readOnly} onClick={() => setSwapping('all')}>
              Em todos os dias ({daysWith.length})
            </button>
          </div>
        )}
        <button
          type="button"
          className="edit-remove"
          disabled={readOnly}
          onClick={() => {
            if (!confirmRemoval(removePlannedQuestion(name, day, run))) return
            dispatch({ type: 'removePlannedExercise', planId, blockId, dayId, exerciseId: p.exerciseId })
            onClose()
          }}
        >
          Remover de {day.name}
        </button>
      </div>
      {(swapping === 'day' || swapping === 'all') && (
        <ExercisePicker
          eyebrow={swapping === 'all' ? `${name} em todos os dias` : day.name}
          current={name}
          order={swapping === 'all' ? 'otherAngle' : 'sameMovement'}
          exercises={exercises}
          taken={(swapping === 'all' ? daysWith : [day]).flatMap((d) => d.exercises.map((x) => nameOf(x.exerciseId)))}
          onPick={swap}
          onClose={() => setSwapping(null)}
        />
      )}
    </Panel>
  )
}
