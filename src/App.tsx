import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { parseIsoDate, toIsoDate } from './domain/dates.ts'
import { defaultStorage } from './domain/persistence.ts'
import { equipmentReducer } from './domain/equipment.ts'
import type { StorageSession } from './domain/storageSession.ts'
import { STORES } from './domain/stores.ts'
import type { StoreDef } from './domain/stores.ts'
import type { IsoDate } from './domain/types.ts'
import { workoutReducer } from './domain/workoutReducer.ts'
import { BackupSection } from './ui/BackupSection.tsx'
import { FeedbackButton } from './ui/FeedbackButton.tsx'
import { ReadOnlyLine } from './ui/ReadOnlyLine.tsx'
import { StorageSessionContext } from './ui/storageSessionContext.ts'
import { SyncLine } from './ui/SyncLine.tsx'
import { WorkoutView } from './ui/WorkoutView.tsx'
import type { Sync } from './sync.ts'

/**
 * `#treino/2026-10-06` opens Treino on that date; any other hash opens on today and follows it past midnight. A
 * malformed date reads as none.
 */
function dateFromHash(): IsoDate | null {
  const [id, arg] = window.location.hash.slice(1).split('/')
  return id === 'treino' && arg ? parseIsoDate(arg) : null
}

/** The local date, kept current past midnight and when the tab comes back after sleeping. */
function useToday(): IsoDate {
  const [today, setToday] = useState(() => toIsoDate(new Date()))
  useEffect(() => {
    let timer = 0
    const refresh = () => {
      const now = new Date()
      setToday(toIsoDate(now))
      window.clearTimeout(timer)
      timer = window.setTimeout(refresh, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime())
    }
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    timer = window.setTimeout(refresh, 0)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return today
}

const dropChange = () => {}

function useSaveAfterChange<T>(session: StorageSession, def: StoreDef<T>, value: T, asOpened: boolean): void {
  const changed = useRef(false)
  useEffect(() => {
    changed.current ||= !asOpened
    if (changed.current) void session.saveStore(def, value, defaultStorage())
  }, [session, def, value, asOpened])
}

export default function App({ sync, session }: { sync: Sync | null; session: StorageSession }) {
  const readOnly = sync === null
  const [opened] = useState(() => session.openAll(defaultStorage()))
  const stored = opened.data
  const [workouts, dispatchWorkouts] = useReducer(workoutReducer, { exercises: stored.exercises, ...stored.workoutPlans, sessions: stored.workoutSessions })
  const [equipment, dispatchEquipment] = useReducer(equipmentReducer, stored.equipment)
  const [routeDate, setRouteDate] = useState(dateFromHash)
  const today = useToday()
  const date = routeDate ?? today
  const onDate = (next: IsoDate) => (window.location.hash = `treino/${next}`)

  useEffect(() => session.saveMigrated(opened, defaultStorage()), [session, opened])
  useSaveAfterChange(session, STORES.exercises, workouts.exercises, workouts.exercises === stored.exercises)
  const { plans, activePlanId } = workouts
  const workoutPlans = useMemo(() => ({ plans, activePlanId }), [plans, activePlanId])
  useSaveAfterChange(session, STORES.workoutPlans, workoutPlans, plans === stored.workoutPlans.plans && activePlanId === stored.workoutPlans.activePlanId)
  useSaveAfterChange(session, STORES.workoutSessions, workouts.sessions, workouts.sessions === stored.workoutSessions)
  useSaveAfterChange(session, STORES.equipment, equipment, equipment === stored.equipment)
  useEffect(() => {
    // popstate fires with the navigation itself and hashchange only after the next frame, so whichever comes first routes.
    const onNavigate = () => setRouteDate(dateFromHash())
    window.addEventListener('popstate', onNavigate)
    window.addEventListener('hashchange', onNavigate)
    return () => {
      window.removeEventListener('popstate', onNavigate)
      window.removeEventListener('hashchange', onNavigate)
    }
  }, [])

  return (
    <StorageSessionContext value={session}>
      <div>
        <div className="page">
          <SyncLine sync={sync} />
          {readOnly && <ReadOnlyLine />}

          <main className="main">
            <WorkoutView state={workouts} dispatch={readOnly ? dropChange : dispatchWorkouts} date={date} today={today} onDate={onDate} equipment={equipment} dispatchEquipment={readOnly ? dropChange : dispatchEquipment} />
          </main>
          <BackupSection canImport={!readOnly} />
          <FeedbackButton />
        </div>
      </div>
    </StorageSessionContext>
  )
}
