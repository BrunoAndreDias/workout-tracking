import type { ExerciseId, WorkoutSessionId } from '../domain/types.ts'
import type { CardRow, SupersetBlock } from '../modules/workout-session/sessionCard.ts'
import { CurrentCardio, CurrentExercise } from './FocusCurrent.tsx'
import { JoinLink, SupersetCard } from './FocusSuperset.tsx'

interface Props {
  sessionId: WorkoutSessionId
  row: CardRow | undefined
  block: SupersetBlock | undefined
  resting: boolean
  onPick: (exerciseId: ExerciseId) => void
  onOpenSheet: (exerciseId: ExerciseId) => void
  onJoin: () => void
}

export function FocusCurrentCard({ sessionId, row, block, resting, onPick, onOpenSheet, onJoin }: Props) {
  if (row?.kind === 'cardio') return <CurrentCardio key="cardio" sessionId={sessionId} cardio={row.cardio} resting={resting} />
  if (row?.kind !== 'exercise') return null
  const { exercise } = row
  if (block) return <SupersetCard key="block" sessionId={sessionId} block={block} currentId={exercise.exerciseId} onPick={onPick} onOpenSheet={() => onOpenSheet(exercise.exerciseId)} onJoin={onJoin} />
  const foot = exercise.sets.some((set) => !set.done) ? <JoinLink onJoin={onJoin} /> : null
  return <CurrentExercise key={exercise.exerciseId} sessionId={sessionId} lift={exercise} resting={resting} foot={foot} onOpenSheet={() => onOpenSheet(exercise.exerciseId)} />
}
