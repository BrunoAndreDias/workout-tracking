import { CheckIcon, PlusIcon } from './icons.tsx'
import type { ExerciseId, WorkoutSessionId } from '../domain/types.ts'
import type { SupersetBlock } from '../modules/workout-session/sessionCard.ts'
import { CurrentFigures } from './FocusCurrent.tsx'
import { formatFigures } from './format.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { JOIN_ANOTHER, roundHeading } from './texts.ts'

interface Props {
  sessionId: WorkoutSessionId
  block: SupersetBlock
  currentId: ExerciseId
  onPick: (exerciseId: ExerciseId) => void
  onOpenSheet: () => void
  onJoin: () => void
}

export function JoinLink({ onJoin }: { onJoin: () => void }) {
  const readOnly = useReadOnly()
  return (
    <button type="button" className="focus-join" disabled={readOnly} onClick={onJoin}>
      <span className="focus-join-plus" aria-hidden="true">
        <PlusIcon size={16} />
      </span>
      {JOIN_ANOTHER}
    </button>
  )
}

function RoundSegments({ round, rounds }: { round: number; rounds: number }) {
  return (
    <span className="focus-segs" aria-hidden="true">
      {Array.from({ length: rounds }, (_, index) => (
        <i key={index} className={index < round - 1 ? 'seg seg-done' : index === round - 1 ? 'seg seg-current' : 'seg'} />
      ))}
    </span>
  )
}

export function SupersetCard({ sessionId, block, currentId, onPick, onOpenSheet, onJoin }: Props) {
  const heading = roundHeading(block.round, block.rounds)
  const shown = block.members.filter((member) => member.state !== 'out' || member.exercise.exerciseId === currentId)
  const current = block.members.find((member) => member.exercise.exerciseId === currentId)
  const index = current?.exercise.sets.findIndex((set) => !set.done) ?? -1
  return (
    <div className="focus-current">
      <div className="focus-set-head">
        <h3 className="focus-set-label">{heading}</h3>
        <RoundSegments round={block.round} rounds={block.rounds} />
      </div>
      <div className="focus-card focus-block" role="group" aria-label={heading}>
        {shown.map(({ exercise, state, place }) => {
          const { exerciseId, name, sets } = exercise
          if (exerciseId === currentId) {
            return (
              <div key={exerciseId} className="block-current" role="group" aria-label={name}>
                <CurrentFigures sessionId={sessionId} lift={exercise} setLine={index === -1 ? null : `Série ${index + 1} de ${sets.length}`} onOpenSheet={onOpenSheet} />
              </div>
            )
          }
          const last = sets.findLast((set) => set.done)
          const next = sets.find((set) => !set.done)
          const figures = state === 'ticked' ? last : next
          return (
            <button key={exerciseId} type="button" className="block-row" data-exercise-id={exerciseId} onClick={() => onPick(exerciseId)}>
              <span className={state === 'ticked' ? 'block-mark block-mark-done' : 'block-mark'} aria-hidden="true">
                {state === 'ticked' ? <CheckIcon inline /> : place}
              </span>
              <span className="block-name">{name}</span>
              {state === 'ticked' && <span className="sr-only">feito nesta ronda</span>}
              <span className="block-figures">{figures ? formatFigures(figures) : ''}</span>
            </button>
          )
        })}
        <JoinLink onJoin={onJoin} />
      </div>
    </div>
  )
}
