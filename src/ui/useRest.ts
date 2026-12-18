import { useEffect, useState } from 'react'
import type { IsoDate } from '../domain/types.ts'
import type { WorkoutAction } from '../modules/page-data/pageData.ts'
import { nudge, restAfter, restInWorkouts } from '../modules/rest-timer/restTimer.ts'
import type { Rest } from '../modules/rest-timer/restTimer.ts'
import type { RestRecord } from '../modules/rest-timer/restRecord.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { useSettings } from './settingsContext.ts'
import { useRestSignals } from './useRestSignals.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface RestControls {
  readonly rest: Rest | null
  readonly dispatch: (action: WorkoutAction) => void
  readonly nudge: (seconds: number) => void
  readonly skip: () => void
}

export function useRest(record: RestRecord, today: IsoDate): RestControls {
  const { state, dispatch } = useWorkouts()
  const readOnly = useReadOnly()
  const { rest: lengths, sound, automaticRest } = useSettings().state
  const [running, setRunning] = useState(() => record.restore(Date.now()))
  const [clear] = useState(() => () => setRunning(null))
  const rest = automaticRest ? running && restInWorkouts(running, state) : null
  if (running && !rest) setRunning(null)
  useEffect(() => record.save(rest), [record, rest])
  const unlockSound = useRestSignals(rest, sound, clear)
  return {
    rest,
    dispatch(action) {
      if (action.type === 'setSetDone') {
        const next = restAfter(action, { today, workouts: state, lengths, automatic: automaticRest, readOnly, running: rest, now: Date.now() })
        if (next.kind === 'cancel') setRunning(null)
        if (next.kind === 'start') {
          unlockSound()
          setRunning(next.rest)
        }
      }
      dispatch(action)
    },
    nudge: (seconds) => setRunning(rest && nudge(rest, seconds, Date.now())),
    skip: clear,
  }
}
