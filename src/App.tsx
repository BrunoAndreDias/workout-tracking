import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { parseIsoDate, toIsoDate } from './domain/dates.ts'
import { EQUIPMENT_UNCHANGED } from './modules/equipment/equipmentChange.ts'
import type { EquipmentAction, EquipmentChanged } from './modules/equipment/equipmentChange.ts'
import type { PageData } from './modules/page-data/pageData.ts'
import type { IsoDate, WorkoutSessionId } from './domain/types.ts'
import type { WorkoutAction } from './modules/page-data/pageData.ts'
import type { SettingsChange } from './modules/settings/settings.ts'
import { BackupSection } from './ui/BackupSection.tsx'
import { BottomNav } from './ui/BottomNav.tsx'
import type { Section } from './ui/BottomNav.tsx'
import { EquipmentContext } from './ui/equipmentContext.ts'
import { FeedbackButton } from './ui/FeedbackButton.tsx'
import { HomeView } from './ui/HomeView.tsx'
import { ReadOnlyLine } from './ui/ReadOnlyLine.tsx'
import { ReadOnlyContext } from './ui/readOnlyContext.ts'
import { SettingsButton } from './ui/SettingsButton.tsx'
import { SettingsContext } from './ui/settingsContext.ts'
import { SideNav } from './ui/SideNav.tsx'
import type { Destination } from './ui/SideNav.tsx'
import { StorageSessionContext } from './ui/storageSessionContext.ts'
import { useCrashOnThrow } from './ui/useCrashOnThrow.ts'
import { SyncLine } from './ui/SyncLine.tsx'
import { ThemeToggle } from './ui/ThemeToggle.tsx'
import { useSidebarWidth } from './ui/useMedia.ts'
import { WorkoutStoreContext } from './ui/workoutStoreContext.ts'
import { WorkoutView } from './ui/WorkoutView.tsx'
import type { WorkoutTab } from './ui/WorkoutView.tsx'

type Route = { readonly section: 'home' } | { readonly section: 'workout'; readonly date: IsoDate | null }

function routeFromHash(): Route {
  const [id, arg] = window.location.hash.slice(1).split('/')
  if (id !== 'treino') return { section: 'home' }
  return { section: 'workout', date: arg ? parseIsoDate(arg) : null }
}

const routeDateOf = (route: Route): IsoDate | null => (route.section === 'workout' ? route.date : null)

const openWorkout = (date: IsoDate | null) => (window.location.hash = date ? `treino/${date}` : 'treino')

const scrollToTop = () => window.scrollTo(0, 0)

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

export default function App({ page }: { page: PageData }) {
  const { access } = page
  const sync = access.kind === 'synced' ? access.sync : null
  const view = useSyncExternalStore(page.subscribe, page.current)
  const [section, setSection] = useState<Section>(() => routeFromHash().section)
  const [routeDate, setRouteDate] = useState(() => routeDateOf(routeFromHash()))
  const [tab, setTab] = useState<WorkoutTab>('log')
  const [reveal, setReveal] = useState<WorkoutSessionId | null>(null)
  const today = useToday()
  const sidebar = useSidebarWidth()
  const date = routeDate ?? today
  const onDate = (next: IsoDate) => (window.location.hash = `treino/${next}`)
  const dispatchWorkouts = useCrashOnThrow<WorkoutAction, void>(page.changeWorkouts, undefined)
  const dispatchEquipment = useCrashOnThrow<EquipmentAction, EquipmentChanged>(page.changeEquipment, EQUIPMENT_UNCHANGED)
  const workoutStore = useMemo(() => ({ state: view.workouts, dispatch: dispatchWorkouts }), [view.workouts, dispatchWorkouts])
  const equipmentStore = useMemo(() => ({ state: view.equipment, dispatch: dispatchEquipment }), [view.equipment, dispatchEquipment])
  const dispatchSettings = useCrashOnThrow<SettingsChange, void>(page.changeSettings, undefined)
  const settingsStore = useMemo(() => ({ state: view.settings, dispatch: dispatchSettings }), [view.settings, dispatchSettings])

  useEffect(() => {
    const onNavigate = () => {
      const route = routeFromHash()
      setSection(route.section)
      if (route.section === 'workout') setRouteDate(route.date)
    }
    window.addEventListener('popstate', onNavigate)
    window.addEventListener('hashchange', onNavigate)
    return () => {
      window.removeEventListener('popstate', onNavigate)
      window.removeEventListener('hashchange', onNavigate)
    }
  }, [])

  const onSection = (next: Section) => {
    scrollToTop()
    if (next === section) return
    if (next === 'home') window.location.hash = 'inicio'
    else openWorkout(routeDate)
  }
  const openTab = (next: WorkoutTab, at: IsoDate | null) => {
    setTab(next)
    scrollToTop()
    openWorkout(at)
  }
  const onTab = (next: WorkoutTab) => {
    setTab(next)
    scrollToTop()
  }
  const onDestination = (next: Destination) => (next === 'home' ? onSection('home') : openTab(next, routeDate))

  return (
    <StorageSessionContext value={page.storage}>
      <ReadOnlyContext value={!page.allows.change}>
        <WorkoutStoreContext value={workoutStore}>
          <EquipmentContext value={equipmentStore}>
            <SettingsContext value={settingsStore}>
              <div className="page">
                <SyncLine sync={sync} />
                {access.kind !== 'synced' && <ReadOnlyLine access={access.kind} />}
                <h1 className="sr-only">Treino</h1>
                {!sidebar && (
                  <div className="top-bar">
                    <SettingsButton />
                    <ThemeToggle />
                  </div>
                )}

                {section === 'home' && (
                  <main className="main">
                    <HomeView today={today} onOpenLog={(sessionId) => { setReveal(sessionId); openTab('log', null) }} onOpenPlan={() => openTab('plan', routeDate)} />
                  </main>
                )}
                <main className="main" hidden={section !== 'workout'}>
                  <WorkoutView date={date} today={today} onDate={onDate} restRecord={page.rest} tab={tab} onTab={onTab} reveal={section === 'workout' ? reveal : null} onRevealed={() => setReveal(null)} />
                </main>
                {section === 'workout' && <BackupSection page={page} />}
                <FeedbackButton />
                {sidebar ? <SideNav current={section === 'home' ? 'home' : tab} onPick={onDestination} /> : <BottomNav section={section} onSection={onSection} />}
              </div>
            </SettingsContext>
          </EquipmentContext>
        </WorkoutStoreContext>
      </ReadOnlyContext>
    </StorageSessionContext>
  )
}
