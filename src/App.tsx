import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { parseIsoDate, toIsoDate } from './domain/dates.ts'
import { isWorkoutSessionId } from './domain/ids.ts'
import { EQUIPMENT_UNCHANGED } from './modules/equipment/equipmentChange.ts'
import type { EquipmentAction, EquipmentChanged } from './modules/equipment/equipmentChange.ts'
import type { PageData } from './modules/page-data/pageData.ts'
import type { IsoDate, WorkoutSessionId } from './domain/types.ts'
import type { WorkoutAction } from './modules/page-data/pageData.ts'
import type { SettingsChange } from './modules/settings/settings.ts'
import { BottomNav } from './ui/BottomNav.tsx'
import type { Section } from './ui/BottomNav.tsx'
import { EquipmentContext } from './ui/equipmentContext.ts'
import { FeedbackButton } from './ui/FeedbackButton.tsx'
import { HomeView } from './ui/HomeView.tsx'
import { PageDataContext } from './ui/pageDataContext.ts'
import { ReadOnlyLine } from './ui/ReadOnlyLine.tsx'
import { ReadOnlyContext } from './ui/readOnlyContext.ts'
import { SettingsButton } from './ui/SettingsButton.tsx'
import { SettingsContext } from './ui/settingsContext.ts'
import { SideNav } from './ui/SideNav.tsx'
import type { Destination } from './ui/SideNav.tsx'
import { StorageSessionContext } from './ui/storageSessionContext.ts'
import { useCrashOnThrow } from './ui/useCrashOnThrow.ts'
import { SyncLine } from './ui/SyncLine.tsx'
import { useSidebarWidth } from './ui/useMedia.ts'
import { WorkoutStoreContext } from './ui/workoutStoreContext.ts'
import { WorkoutView } from './ui/WorkoutView.tsx'
import type { WorkoutTab } from './ui/WorkoutView.tsx'

type Route = { readonly section: 'home' } | { readonly section: 'workout'; readonly date: IsoDate | null; readonly focus: WorkoutSessionId | null }

function routeFromHash(): Route {
  const [id, arg, session] = window.location.hash.slice(1).split('/')
  if (id !== 'treino') return { section: 'home' }
  const date = arg ? parseIsoDate(arg) : null
  return { section: 'workout', date, focus: date && session && isWorkoutSessionId(session) ? session : null }
}

const routeDateOf = (route: Route): IsoDate | null => (route.section === 'workout' ? route.date : null)

const routeFocusOf = (route: Route): WorkoutSessionId | null => (route.section === 'workout' ? route.focus : null)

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
  const saveCrash = useSyncExternalStore(page.subscribe, page.crashed)
  if (saveCrash) throw saveCrash.error
  const [section, setSection] = useState<Section>(() => routeFromHash().section)
  const [routeDate, setRouteDate] = useState(() => routeDateOf(routeFromHash()))
  const [routeFocus, setRouteFocus] = useState(() => routeFocusOf(routeFromHash()))
  const [tab, setTab] = useState<WorkoutTab>('log')
  const [reveal, setReveal] = useState<WorkoutSessionId | null>(null)
  const today = useToday()
  const sidebar = useSidebarWidth()
  const date = routeDate ?? today
  const sessionHere = routeFocus === null ? undefined : view.workouts.sessions.find((s) => s.id === routeFocus)
  const focusId = !sidebar && section === 'workout' && sessionHere?.date === date ? routeFocus : null
  const inFocus = focusId !== null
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
      setRouteFocus(routeFocusOf(route))
    }
    window.addEventListener('popstate', onNavigate)
    window.addEventListener('hashchange', onNavigate)
    return () => {
      window.removeEventListener('popstate', onNavigate)
      window.removeEventListener('hashchange', onNavigate)
    }
  }, [])

  useEffect(() => {
    if (routeFocus === null || sessionHere !== undefined) return
    window.history.replaceState(null, '', `#treino/${date}`)
  }, [routeFocus, sessionHere, date])

  const openFocus = (at: IsoDate, sessionId: WorkoutSessionId) => {
    setTab('log')
    scrollToTop()
    window.location.hash = `treino/${at}/${sessionId}`
  }
  const leaveFocus = () => {
    scrollToTop()
    window.location.replace(`#treino/${date}`)
  }
  const onOpenLog = (sessionId: WorkoutSessionId) => {
    if (!sidebar) return openFocus(today, sessionId)
    setReveal(sessionId)
    openTab('log', null)
  }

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
    <PageDataContext value={page}>
    <StorageSessionContext value={page.storage}>
      <ReadOnlyContext value={!page.allows.change}>
        <WorkoutStoreContext value={workoutStore}>
          <EquipmentContext value={equipmentStore}>
            <SettingsContext value={settingsStore}>
              <div className={inFocus ? 'page page-focus' : 'page'}>
                <SyncLine sync={sync} />
                {access.kind !== 'synced' && <ReadOnlyLine access={access.kind} />}
                <h1 className="sr-only">Treino</h1>
                {!sidebar && section === 'home' && (
                  <div className="top-bar">
                    <SettingsButton />
                  </div>
                )}

                {section === 'home' && (
                  <main className="main">
                    <HomeView today={today} onOpenLog={onOpenLog} onOpenDate={(at) => openTab('log', at)} onOpenPlan={() => openTab('plan', routeDate)} />
                  </main>
                )}
                <main className="main" hidden={section !== 'workout'}>
                  <WorkoutView date={date} today={today} onDate={onDate} restRecord={page.rest} tab={tab} onTab={onTab} reveal={section === 'workout' ? reveal : null} onRevealed={() => setReveal(null)} focus={focusId} onFocus={(sessionId) => openFocus(date, sessionId)} onBack={leaveFocus} onConclude={() => (window.location.hash = 'inicio')} />
                </main>
                {!inFocus && <FeedbackButton />}
                {sidebar ? <SideNav current={section === 'home' ? 'home' : tab} onPick={onDestination} /> : !inFocus && <BottomNav section={section} onSection={onSection} />}
              </div>
            </SettingsContext>
          </EquipmentContext>
        </WorkoutStoreContext>
      </ReadOnlyContext>
    </StorageSessionContext>
    </PageDataContext>
  )
}
