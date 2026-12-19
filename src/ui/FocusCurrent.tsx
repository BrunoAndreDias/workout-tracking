import type { ReactNode } from 'react'
import { MAX_TYPED } from '../domain/numbers.ts'
import { steppedLoad } from '../domain/progression.ts'
import type { ExerciseId, WorkoutSessionId } from '../domain/types.ts'
import type { CardioRow, ExerciseRow } from '../modules/workout-session/sessionCard.ts'
import { CountField } from './CountField.tsx'
import { CloseIcon, MoreIcon } from './icons.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { confirmRemoval, removeCardioQuestion } from './removals.ts'
import { SessionCardioRow } from './SessionCardioRow.tsx'
import { useSettings } from './settingsContext.ts'
import { Stepper } from './Stepper.tsx'
import { CARDIO, CARDIO_MINUTES } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'
import { LiftSetRows, LiftTarget } from './WorkoutSessionCard.tsx'

const CARDIO_STEP = 5

const nothingToFold = () => undefined

interface ExerciseProps {
  sessionId: WorkoutSessionId
  lift: ExerciseRow
  resting: boolean
  foot: ReactNode
  onOpenSheet: () => void
}

export function CurrentExercise({ sessionId, lift, resting, foot, onOpenSheet }: ExerciseProps) {
  const { sets } = lift
  const index = sets.findIndex((set) => !set.done)
  const label = index === -1 ? `${lift.done}/${sets.length} séries feitas` : `${resting ? 'A seguir · ' : ''}Série ${index + 1} de ${sets.length}`
  return (
    <div className="focus-current">
      <div className="focus-set-head">
        <p className="focus-set-label">{label}</p>
        <Segments sets={sets} />
      </div>
      <div className="focus-card" role="group" aria-label={lift.name}>
        <CurrentFigures sessionId={sessionId} lift={lift} setLine={null} onOpenSheet={onOpenSheet} />
        {foot}
      </div>
    </div>
  )
}

interface FiguresProps {
  sessionId: WorkoutSessionId
  lift: ExerciseRow
  setLine: string | null
  onOpenSheet: () => void
}

export function CurrentFigures({ sessionId, lift, setLine, onOpenSheet }: FiguresProps) {
  const { dispatch } = useWorkouts()
  const { state: { progression: { bands } } } = useSettings()
  const { exerciseId, name, sets, painful, target } = lift
  const index = sets.findIndex((set) => !set.done)
  const set = sets[index]
  const head = (
    <div className="focus-card-head">
      <h3 className="focus-card-name">{name}</h3>
      <SheetButton exerciseId={exerciseId} name={name} onOpen={onOpenSheet} />
    </div>
  )
  const painLine = painful && <p className="lift-stop" role="status">Dor acima de 5: pára este exercício.</p>
  if (!set) {
    return (
      <>
        {head}
        {painLine}
        <LiftSetRows sessionId={sessionId} lift={lift} onFold={nothingToFold} />
      </>
    )
  }
  const number = index + 1
  const kgTo = (direction: 1 | -1) => steppedLoad(set.kg ?? 0, direction, bands)
  const setKg = (kg: number | null) => dispatch({ type: 'setSetKg', sessionId, exerciseId, index, kg })
  const setReps = (reps: number | null) => dispatch({ type: 'setSetReps', sessionId, exerciseId, index, reps })
  const kgDown = set.kg === null ? null : kgTo(-1)
  const kgUp = kgTo(1)
  const reps = set.reps
  return (
    <>
      {head}
      {setLine !== null && <p className="focus-set-line">{setLine}</p>}
      {painLine}
      <LiftTarget target={target} figures />
      <div className="focus-figures">
        <div className="focus-figure" data-chars={chars(set.kg)}>
          <CountField value={set.kg} required={false} decimal min={0} max={MAX_TYPED} placeholder="—" label={`Kg da série ${number} de ${name}`} onCommit={setKg} />
          <Stepper what="kg" canDown={kgDown !== null} canUp={kgUp !== null} onDown={() => setKg(kgDown)} onUp={() => setKg(kgUp)}>
            <span className="focus-unit">kg</span>
          </Stepper>
        </div>
        <span className="focus-times" aria-hidden="true">×</span>
        <div className="focus-figure" data-chars={chars(reps)}>
          <CountField value={reps} required={false} decimal={false} min={0} max={MAX_TYPED} placeholder="—" label={`Repetições da série ${number} de ${name}`} onCommit={setReps} />
          <Stepper what="repetições" canDown={reps !== null && reps > 0} canUp={(reps ?? 0) < MAX_TYPED} onDown={() => setReps((reps ?? 1) - 1)} onUp={() => setReps((reps ?? 0) + 1)}>
            <span className="focus-unit">reps</span>
          </Stepper>
        </div>
      </div>
    </>
  )
}

function SheetButton({ exerciseId, name, onOpen }: { exerciseId: ExerciseId; name: string; onOpen: () => void }) {
  return (
    <button type="button" className="icon-btn" data-exercise-id={exerciseId} aria-label={`Mais opções de ${name}`} aria-haspopup="dialog" onClick={onOpen}>
      <MoreIcon />
    </button>
  )
}

const chars = (value: number | null) => Math.min(8, Math.max(3, String(value ?? '').length))

function Segments({ sets }: { sets: ExerciseRow['sets'] }) {
  const current = sets.findIndex((set) => !set.done)
  return (
    <span className="focus-segs" aria-hidden="true">
      {sets.map((set, index) => (
        <i key={index} className={set.done ? 'seg seg-done' : index === current ? 'seg seg-current' : 'seg'} />
      ))}
    </span>
  )
}

interface CardioProps {
  sessionId: WorkoutSessionId
  cardio: CardioRow
  resting: boolean
}

export function CurrentCardio({ sessionId, cardio, resting }: CardioProps) {
  const { dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  if (cardio.done) return <div className="focus-current"><SessionCardioRow sessionId={sessionId} cardio={cardio} /></div>
  const minutes = cardio.minutes
  const setMinutes = (next: number | null) => dispatch({ type: 'setSessionCardio', sessionId, minutes: next })
  return (
    <div className="focus-current">
      <div className="focus-set-head">
        <p className="focus-set-label">{resting ? 'A seguir · ' : ''}{CARDIO}</p>
      </div>
      <div className="focus-card" role="group" aria-label={CARDIO}>
        <div className="focus-card-head">
          <h3 className="focus-card-name">{CARDIO}</h3>
          <button type="button" className="icon-btn" aria-label="Remover cardio" disabled={readOnly} onClick={() => confirmRemoval(removeCardioQuestion(minutes)) && dispatch({ type: 'removeSessionCardio', sessionId })}>
            <CloseIcon size={16} />
          </button>
        </div>
        <div className="focus-figures">
          <div className="focus-figure">
            <CountField value={minutes} required={false} decimal={false} min={0} max={MAX_TYPED} placeholder="—" label={CARDIO_MINUTES} onCommit={setMinutes} />
            <Stepper what="minutos" canDown={minutes !== null && minutes > 0} canUp={(minutes ?? 0) < MAX_TYPED} onDown={() => setMinutes(Math.max(0, (minutes ?? 0) - CARDIO_STEP))} onUp={() => setMinutes(Math.min(MAX_TYPED, (minutes ?? 0) + CARDIO_STEP))}>
              <span className="focus-unit">min</span>
            </Stepper>
          </div>
        </div>
      </div>
    </div>
  )
}
