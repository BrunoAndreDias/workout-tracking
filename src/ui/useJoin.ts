import { useState } from 'react'
import type { ExerciseId } from '../domain/types.ts'
import type { Superset, WorkoutSession } from '../domain/workouts.ts'
import type { CardRow, ExerciseRow, SessionCard, SupersetBlock } from '../modules/workout-session/sessionCard.ts'
import { blockOf } from '../modules/workout-session/sessionFocus.ts'
import type { FocusPick } from '../modules/workout-session/sessionFocus.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Joined {
  readonly count: number
  readonly before: readonly Superset[]
}

interface JoinControls {
  readonly block: SupersetBlock | undefined
  readonly open: boolean
  readonly joined: Joined | null
  readonly candidates: readonly ExerciseRow[]
  readonly withNames: readonly string[]
  readonly show: () => void
  readonly hide: () => void
  readonly join: (exerciseIds: readonly ExerciseId[]) => void
  readonly undo: () => void
  readonly forget: () => void
}

const pendingLifts = (rows: readonly CardRow[], skip: ReadonlySet<ExerciseId>): readonly ExerciseRow[] =>
  rows.flatMap((row) => (row.kind === 'exercise' && !skip.has(row.exercise.exerciseId) && row.exercise.sets.some((set) => !set.done) ? [row.exercise] : []))

export function useJoin(session: WorkoutSession, card: SessionCard, current: FocusPick | null): JoinControls {
  const { dispatch } = useWorkouts()
  const [open, setOpen] = useState(false)
  const [joined, setJoined] = useState<Joined | null>(null)
  const block = blockOf(card, current)
  const currentId = current?.kind === 'exercise' ? current.exerciseId : null
  const together = block ? block.members.filter((m) => m.state !== 'out').map((m) => m.exercise) : card.rows.flatMap((row) => (row.kind === 'exercise' && row.exercise.exerciseId === currentId ? [row.exercise] : []))
  const skip = new Set<ExerciseId>([...(block?.members.map((m) => m.exercise.exerciseId) ?? []), ...(currentId === null ? [] : [currentId])])
  return {
    block,
    open,
    joined,
    candidates: pendingLifts(card.rows, skip),
    withNames: together.map((lift) => lift.name),
    show: () => setOpen(true),
    hide: () => setOpen(false),
    join(exerciseIds) {
      if (currentId === null) return
      setJoined({ count: exerciseIds.length, before: session.supersets ?? [] })
      dispatch({ type: 'joinSuperset', sessionId: session.id, exerciseId: currentId, joining: exerciseIds })
      setOpen(false)
    },
    undo() {
      if (joined) dispatch({ type: 'setSupersets', sessionId: session.id, supersets: joined.before })
      setJoined(null)
    },
    forget: () => setJoined(null),
  }
}
