import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import type { Dispatch, Reducer } from 'react'
import { parseIsoDate, toIsoDate } from './domain/dates.ts'
import { equipmentReducer } from './domain/equipment.ts'
import type { AppData, StorageSession } from './modules/storage/session.ts'
import type { IsoDate } from './domain/types.ts'
import { workoutReducer } from './domain/workoutReducer.ts'
import { BackupSection } from './ui/BackupSection.tsx'
import { EquipmentContext } from './ui/equipmentContext.ts'
import { FeedbackButton } from './ui/FeedbackButton.tsx'
import { ReadOnlyLine } from './ui/ReadOnlyLine.tsx'
import { ReadOnlyContext } from './ui/readOnlyContext.ts'
import { StorageSessionContext } from './ui/storageSessionContext.ts'
import { SyncLine } from './ui/SyncLine.tsx'
import { WorkoutStoreContext } from './ui/workoutStoreContext.ts'
import { WorkoutView } from './ui/WorkoutView.tsx'
import type { Sync } from './modules/sync/sync.ts'

function dateFromHash(): IsoDate | null {
  const [id, arg] = window.location.hash.slice(1).split('/')
  return id === 'treino' && arg ? parseIsoDate(arg) : null
}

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

function useStore<S, A extends { type: string }>(reducer: Reducer<S, A>, state: S, dispatch: Dispatch<A>, readOnly: boolean, viewType: A['type']): { state: S; dispatch: Dispatch<A> } {
  const [viewed, setViewed] = useState<S | null>(null)
  return useMemo(() => {
    if (!readOnly) return { state, dispatch }
    const view = (action: A) => {
      if (action.type === viewType) setViewed((shown) => reducer(shown ?? state, action))
    }
    return { state: viewed ?? state, dispatch: view }
  }, [reducer, state, dispatch, readOnly, viewType, viewed])
}

function useSaveAfterChange<N extends keyof AppData>(session: StorageSession, name: N, value: AppData[N], asOpened: boolean): void {
  const changed = useRef(false)
  useEffect(() => {
    changed.current ||= !asOpened
    if (changed.current) void session.saveStore(name, value)
  }, [session, name, value, asOpened])
}

export type StoreAccess = { readonly kind: 'synced'; readonly sync: Sync } | { readonly kind: 'readOnly' } | { readonly kind: 'serverDown' }

export default function App({ access, session }: { access: StoreAccess; session: StorageSession }) {
  const sync = access.kind === 'synced' ? access.sync : null
  const readOnly = sync === null
  const serverDown = access.kind === 'serverDown'
  const [opened] = useState(() => session.openAll())
  const stored = opened.data
  const [workouts, dispatchWorkouts] = useReducer(workoutReducer, { exercises: stored.exercises, ...stored.workoutPlans, sessions: stored.workoutSessions })
  const [equipment, dispatchEquipment] = useReducer(equipmentReducer, stored.equipment)
  const [routeDate, setRouteDate] = useState(dateFromHash)
  const today = useToday()
  const date = routeDate ?? today
  const onDate = (next: IsoDate) => (window.location.hash = `treino/${next}`)
  const workoutStore = useStore(workoutReducer, workouts, dispatchWorkouts, readOnly, 'activatePlan')
  const equipmentStore = useStore(equipmentReducer, equipment, dispatchEquipment, readOnly, 'setActiveGym')

  useEffect(() => session.saveMigrated(opened), [session, opened])
  useSaveAfterChange(session, 'exercises', workouts.exercises, workouts.exercises === stored.exercises)
  const { plans, activePlanId } = workouts
  const workoutPlans = useMemo(() => ({ plans, activePlanId }), [plans, activePlanId])
  useSaveAfterChange(session, 'workoutPlans', workoutPlans, plans === stored.workoutPlans.plans && activePlanId === stored.workoutPlans.activePlanId)
  useSaveAfterChange(session, 'workoutSessions', workouts.sessions, workouts.sessions === stored.workoutSessions)
  useSaveAfterChange(session, 'equipment', equipment, equipment === stored.equipment)
  useEffect(() => {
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
          {readOnly && <ReadOnlyLine serverDown={serverDown} />}

          <main className="main">
            <ReadOnlyContext value={readOnly}>
              <WorkoutStoreContext value={workoutStore}>
                <EquipmentContext value={equipmentStore}>
                  <WorkoutView date={date} today={today} onDate={onDate} />
                </EquipmentContext>
              </WorkoutStoreContext>
            </ReadOnlyContext>
          </main>
          <BackupSection canImport={!readOnly} serverDown={serverDown} />
          <FeedbackButton />
        </div>
      </div>
    </StorageSessionContext>
  )
}
