import { useEffect, useId, useState } from 'react'
import { isWorkoutSessionId, newId } from '../domain/ids.ts'
import type { ExerciseId, IsoDate, WorkoutSessionId } from '../domain/types.ts'
import { sessionsOn } from '../domain/sessions.ts'
import { knownNames } from '../domain/workouts.ts'
import { blockState, lightFor as lightForExercise } from '../modules/block-state/index.ts'
import type { RestRecord } from '../modules/rest-timer/restRecord.ts'
import type { WorkoutDay, WorkoutSession } from '../domain/workouts.ts'
import { DateStepper } from './DateStepper.tsx'
import { EquipmentView } from './EquipmentView.tsx'
import { LastWeekPanel } from './LastWeekPanel.tsx'
import { FocusSession } from './FocusSession.tsx'
import { RestBar } from './RestBar.tsx'
import { useRest } from './useRest.ts'
import { useSidebarWidth } from './useMedia.ts'
import { PlusIcon } from './icons.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { sessionTitle } from './format.ts'
import { SettingsButton } from './SettingsButton.tsx'
import { SessionSummaryCard } from './SessionSummaryCard.tsx'
import { StartPicker } from './StartPicker.tsx'
import { startTitle } from './texts.ts'
import { WorkoutPlanEditor } from './WorkoutPlanEditor.tsx'
import type { CardFolds } from '../modules/workout-session/sessionCard.ts'
import { WorkoutSessionCard } from './WorkoutSessionCard.tsx'
import { useWorkouts, WorkoutStoreContext } from './workoutStoreContext.ts'

interface Props {
  date: IsoDate
  today: IsoDate
  onDate: (date: IsoDate) => void
  restRecord: RestRecord
  tab: WorkoutTab
  onTab: (tab: WorkoutTab) => void
  reveal: WorkoutSessionId | null
  onRevealed: () => void
  focus: WorkoutSessionId | null
  onFocus: (sessionId: WorkoutSessionId) => void
  onBack: () => void
  onConclude: () => void
}

const TABS = [
  { id: 'log', label: 'Registo' },
  { id: 'plan', label: 'Plano de treino' },
  { id: 'equipment', label: 'Material' },
] as const

export type WorkoutTab = (typeof TABS)[number]['id']

export function WorkoutView({ date, today, onDate, restRecord, tab, onTab, reveal, onRevealed, focus, onFocus, onBack, onConclude }: Props) {
  const { state, dispatch } = useWorkouts()
  const titleId = useId()
  const [addingAfter, setAddingAfter] = useState<{ date: IsoDate; count: number } | null>(null)
  const { rest, dispatch: logDispatch, nudge, skip } = useRest(restRecord, today)
  const readOnly = useReadOnly()
  const sidebar = useSidebarWidth()
  const [foldMemory] = useState(() => new Map<WorkoutSessionId, CardFolds>())
  const sessions = sessionsOn(state.sessions, date)
  const adding = addingAfter?.date === date && addingAfter.count === sessions.length
  const activePlan = state.plans.find((p) => p.id === state.activePlanId)
  const now = activePlan && blockState(activePlan, state.sessions, date)
  const days = now?.days ?? []
  const goTo = (to: IsoDate) => {
    setAddingAfter(null)
    onDate(to)
  }
  const start = (day: WorkoutDay | null) => {
    const sessionId = newId(isWorkoutSessionId)
    dispatch({ type: 'startSession', sessionId, date, dayId: day?.id ?? null })
    if (!sidebar) onFocus(sessionId)
  }
  const lightFor = (s: WorkoutSession) => (id: ExerciseId) => now !== undefined && lightForExercise(now, id) && days.some(({ day }) => day.id === s.workoutDayId)
  const focused = sessions.find((s) => s.id === focus)

  useEffect(() => {
    if (reveal === null || tab !== 'log') return
    const card = document.getElementById(`session-${reveal}`)
    if (!card) return
    card.scrollIntoView({ block: 'start' })
    onRevealed()
  }, [reveal, tab, date, state.sessions, onRevealed])

  const view = () => {
    switch (tab) {
      case 'equipment':
        return <EquipmentView exercises={state.exercises} />
      case 'plan':
        return <WorkoutPlanEditor today={today} />
      case 'log':
        return (
          <>
            {activePlan && <LastWeekPanel plan={activePlan} today={today} />}
            <DateStepper date={date} today={today} onDate={goTo} label="Data do treino" />

            <WorkoutStoreContext value={{ state, dispatch: logDispatch }}>
              {sessions.map((s) =>
                sidebar ? (
                  <WorkoutSessionCard key={s.id} session={s} plans={state.plans} light={lightFor(s)} title={sessionTitle(s, state.plans)} foldMemory={foldMemory} />
                ) : (
                  <SessionSummaryCard key={s.id} session={s} plans={state.plans} title={sessionTitle(s, state.plans)} onOpen={() => onFocus(s.id)} />
                ),
              )}
            </WorkoutStoreContext>

            {sessions.length > 0 && !adding ? (
              <button type="button" className="add-session" disabled={readOnly} onClick={() => setAddingAfter({ date, count: sessions.length })}>
                <PlusIcon size={16} />
                Outro treino neste dia
              </button>
            ) : date > today ? (
              <section className="card day-empty" aria-labelledby={titleId}>
                <h2 id={titleId} className="session-title">{startTitle(sessions.length)}</h2>
                <p className="muted">Dia futuro. Só podes registar até hoje.</p>
              </section>
            ) : (
              <StartPicker
                key={date}
                date={date}
                className="card day-empty"
                labelId={titleId}
                today={today}
                lead={date === today && <p className="muted">Hoje</p>}
                titleId={titleId}
                level={2}
                onStart={start}
              />
            )}
            <RestBar rest={rest} name={rest ? knownNames(state.exercises)(rest.exerciseId) : ''} onNudge={nudge} onSkip={skip} />
          </>
        )
    }
  }

  if (focused) {
    return (
      <WorkoutStoreContext value={{ state, dispatch: logDispatch }}>
        <FocusSession key={focused.id} session={focused} light={lightFor(focused)} title={sessionTitle(focused, state.plans)} rest={rest?.sessionId === focused.id ? rest : null} onNudge={nudge} onSkip={skip} onBack={onBack} onDeleted={onBack} onConclude={onConclude} />
      </WorkoutStoreContext>
    )
  }

  return (
    <>
      {sidebar ? (
        <h2 className="workout-plan-title section-title">{TABS.find((t) => t.id === tab)?.label}</h2>
      ) : (
        <div className="section-tabs">
          <nav className="tabs" aria-label="Treino">
            {TABS.map((t) => (
              <button key={t.id} type="button" className="tab" aria-current={t.id === tab ? 'page' : undefined} onClick={() => onTab(t.id)}>
                {t.label}
              </button>
            ))}
          </nav>
          <SettingsButton />
        </div>
      )}

      {view()}
    </>
  )
}
