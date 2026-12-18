import { useEffect, useId, useState } from 'react'
import { isWorkoutSessionId, newId } from '../domain/ids.ts'
import type { IsoDate, WorkoutSessionId } from '../domain/types.ts'
import { sessionsOn } from '../domain/sessions.ts'
import { knownNames } from '../domain/workouts.ts'
import { blockState } from '../modules/block-state/index.ts'
import type { BlockChange } from '../modules/block-state/index.ts'
import type { RestRecord } from '../modules/rest-timer/restRecord.ts'
import type { Exercise, WorkoutBlock, WorkoutDay, WorkoutSession } from '../domain/workouts.ts'
import { DateStepper } from './DateStepper.tsx'
import { EquipmentView } from './EquipmentView.tsx'
import { FocusSession } from './FocusSession.tsx'
import { ExerciseRunsNotice } from './ExerciseRunsNotice.tsx'
import { RecentSessions } from './RecentSessions.tsx'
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

function BlockNotice({ block, changes: { entering, leaving }, exercises }: { block: WorkoutBlock; changes: BlockChange; exercises: readonly Exercise[] }) {
  if (entering.length === 0 && leaving.length === 0) return null
  const nameOf = knownNames(exercises)
  return (
    <section className="block-notice" aria-label="Novo bloco">
      <p className="block-notice-title">Começa o {block.name} esta semana.</p>
      {entering.length > 0 && <p>Entram: {entering.map(nameOf).join(', ')}</p>}
      {leaving.length > 0 && <p>Saem: {leaving.map(nameOf).join(', ')}</p>}
    </section>
  )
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
  const lightFor = (s: WorkoutSession) => now?.light === true && days.some(({ day }) => day.id === s.workoutDayId)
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
            <DateStepper date={date} today={today} onDate={goTo} label="Data do treino" />

            <WorkoutStoreContext value={{ state, dispatch: logDispatch }}>
              {sessions.map((s) =>
                sidebar ? (
                  <WorkoutSessionCard key={s.id} session={s} plans={state.plans} light={lightFor(s)} title={sessionTitle(s, state.plans)} />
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
            ) : (
              <section className="card day-empty" aria-labelledby={titleId}>
                {date <= today && now?.position.kind === 'inBlock' && now.position.entered && <BlockNotice block={now.block} changes={now.position.entered.changes} exercises={state.exercises} />}
                {date <= today && activePlan && now && (
                  <ExerciseRunsNotice plan={activePlan} block={now.block} due={now.runs.flatMap((r) => (r.status === 'due' ? [r] : []))} today={today} />
                )}
                {date > today ? (
                  <>
                    <h2 id={titleId} className="session-title">{startTitle(sessions.length)}</h2>
                    <p className="muted">Dia futuro. Só podes registar até hoje.</p>
                  </>
                ) : (
                  <StartPicker key={date} date={date} titleId={titleId} level={2} onStart={start} />
                )}
              </section>
            )}
            {date <= today && <RecentSessions date={date} />}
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
