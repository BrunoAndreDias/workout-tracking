import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { parseIsoDate, toIsoDate } from './domain/dates.ts'
import type { EquipmentAction } from './domain/equipment.ts'
import type { PageData } from './modules/page-data/pageData.ts'
import type { IsoDate } from './domain/types.ts'
import type { WorkoutAction } from './modules/page-data/pageData.ts'
import { BackupSection } from './ui/BackupSection.tsx'
import { EquipmentContext } from './ui/equipmentContext.ts'
import { FeedbackButton } from './ui/FeedbackButton.tsx'
import { ReadOnlyLine } from './ui/ReadOnlyLine.tsx'
import { ReadOnlyContext } from './ui/readOnlyContext.ts'
import { StorageSessionContext } from './ui/storageSessionContext.ts'
import { SyncLine } from './ui/SyncLine.tsx'
import { WorkoutStoreContext } from './ui/workoutStoreContext.ts'
import { WorkoutView } from './ui/WorkoutView.tsx'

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

function useCrashOnThrow<A>(change: (action: A) => void): (action: A) => void {
  const [, crash] = useState<null>(null)
  return useCallback(
    (action: A) => {
      try {
        change(action)
      } catch (error) {
        crash(() => {
          throw error
        })
      }
    },
    [change],
  )
}

export default function App({ page }: { page: PageData }) {
  const { access } = page
  const sync = access.kind === 'synced' ? access.sync : null
  const view = useSyncExternalStore(page.subscribe, page.current)
  const [routeDate, setRouteDate] = useState(dateFromHash)
  const today = useToday()
  const date = routeDate ?? today
  const onDate = (next: IsoDate) => (window.location.hash = `treino/${next}`)
  const dispatchWorkouts = useCrashOnThrow<WorkoutAction>(page.changeWorkouts)
  const dispatchEquipment = useCrashOnThrow<EquipmentAction>(page.changeEquipment)
  const workoutStore = useMemo(() => ({ state: view.workouts, dispatch: dispatchWorkouts }), [view.workouts, dispatchWorkouts])
  const equipmentStore = useMemo(() => ({ state: view.equipment, dispatch: dispatchEquipment }), [view.equipment, dispatchEquipment])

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
    <StorageSessionContext value={page.storage}>
      <div>
        <div className="page">
          <SyncLine sync={sync} />
          {access.kind !== 'synced' && <ReadOnlyLine access={access.kind} />}

          <main className="main">
            <ReadOnlyContext value={!page.allows.change}>
              <WorkoutStoreContext value={workoutStore}>
                <EquipmentContext value={equipmentStore}>
                  <WorkoutView date={date} today={today} onDate={onDate} />
                </EquipmentContext>
              </WorkoutStoreContext>
            </ReadOnlyContext>
          </main>
          <BackupSection page={page} />
          <FeedbackButton />
        </div>
      </div>
    </StorageSessionContext>
  )
}
