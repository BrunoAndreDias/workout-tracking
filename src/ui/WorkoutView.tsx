import { useCallback, useEffect, useId, useState } from 'react'
import { isWorkoutSessionId, newId } from '../domain/ids.ts'
import type { IsoDate } from '../domain/types.ts'
import { sessionsOn } from '../domain/sessions.ts'
import { daysOf } from '../domain/splits.ts'
import { findDay, nameLookup } from '../domain/workouts.ts'
import { blockState } from '../modules/block-state/index.ts'
import type { BlockChange } from '../modules/block-state/index.ts'
import type { WorkoutAction } from '../modules/page-data/pageData.ts'
import { nudge, restAfter } from '../modules/rest-timer/restTimer.ts'
import type { Rest } from '../modules/rest-timer/restTimer.ts'
import type { RestRecord } from '../modules/rest-timer/restRecord.ts'
import type { Exercise, WorkoutBlock, WorkoutDay } from '../domain/workouts.ts'
import { DateStepper } from './DateStepper.tsx'
import { EquipmentView } from './EquipmentView.tsx'
import { ExerciseRunsNotice } from './ExerciseRunsNotice.tsx'
import { RecentSessions } from './RecentSessions.tsx'
import { RestBar } from './RestBar.tsx'
import { SettingsButton } from './SettingsButton.tsx'
import { useSettings } from './settingsContext.ts'
import { ThemeToggle } from './ThemeToggle.tsx'
import { useRestSignals } from './useRestSignals.ts'
import { CheckIcon, PlusIcon } from './icons.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { sessionTitle } from './format.ts'
import { WorkoutPlanEditor } from './WorkoutPlanEditor.tsx'
import { WorkoutSessionCard } from './WorkoutSessionCard.tsx'
import { useWorkouts, WorkoutStoreContext } from './workoutStoreContext.ts'

interface Props {
  date: IsoDate
  today: IsoDate
  onDate: (date: IsoDate) => void
  restRecord: RestRecord
}

function blockLine(block: WorkoutBlock, week: number | null, light: boolean): string {
  return [block.name, ...(week === null ? [] : [`semana ${week} de ${block.weeks}`]), ...(light ? ['leve'] : [])].join(' · ')
}

function BlockNotice({ block, changes: { entering, leaving }, exercises }: { block: WorkoutBlock; changes: BlockChange; exercises: readonly Exercise[] }) {
  const nameOf = nameLookup(exercises)
  return (
    <section className="block-notice" aria-label="Novo bloco">
      <p className="block-notice-title">Começa o {block.name} esta semana.</p>
      {entering.length > 0 && <p>Entram: {entering.map(nameOf).join(', ')}</p>}
      {leaving.length > 0 && <p>Saem: {leaving.map(nameOf).join(', ')}</p>}
    </section>
  )
}

const wallClock = (): number => Date.now()

const TABS = [
  { id: 'log', label: 'Registo' },
  { id: 'plan', label: 'Plano de treino' },
  { id: 'equipment', label: 'Material' },
] as const

type Tab = (typeof TABS)[number]['id']

export function WorkoutView({ date, today, onDate, restRecord }: Props) {
  const { state, dispatch } = useWorkouts()
  const titleId = useId()
  const [tab, setTab] = useState<Tab>('log')
  const [adding, setAdding] = useState(false)
  const [rest, setRest] = useState<Rest | null>(() => restRecord.restore(wallClock()))
  useEffect(() => restRecord.save(rest), [restRecord, rest])
  const clearRest = useCallback(() => setRest(null), [])
  const readOnly = useReadOnly()
  const { rest: lengths, sound } = useSettings().state
  const unlockSound = useRestSignals(rest, sound)
  const sessions = sessionsOn(state.sessions, date)
  const activePlan = state.plans.find((p) => p.id === state.activePlanId)
  const now = activePlan && blockState(activePlan, state.sessions, date)
  const next = now?.nextDay
  const days = now ? daysOf(now.block) : []
  const goTo = (to: IsoDate) => {
    setAdding(false)
    onDate(to)
  }
  const start = (day: WorkoutDay | null) => {
    dispatch({ type: 'startSession', sessionId: newId(isWorkoutSessionId), date, dayId: day?.id ?? null })
    setAdding(false)
  }
  const logDispatch = (action: WorkoutAction) => {
    if (action.type === 'setSetDone') {
      const next = restAfter(action, { today, workouts: state, lengths, readOnly, running: rest, now: wallClock() })
      if (next === 'cancel') setRest(null)
      else if (next !== 'keep') {
        unlockSound()
        setRest(next)
      }
    }
    dispatch(action)
  }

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
            {date <= today && <RecentSessions date={date} />}

            <WorkoutStoreContext value={{ state, dispatch: logDispatch }}>
              {sessions.map((s) => {
                const day = s.workoutDayId === null ? undefined : findDay(state.plans, s.workoutDayId)
                return <WorkoutSessionCard key={s.id} session={s} day={day} title={sessionTitle(s, state.plans)} />
              })}
            </WorkoutStoreContext>

            {sessions.length > 0 && !adding ? (
              <button type="button" className="add-session" disabled={readOnly} onClick={() => setAdding(true)}>
                <PlusIcon size={16} />
                Outro treino neste dia
              </button>
            ) : (
              <section className="card day-empty" aria-labelledby={titleId}>
                {date <= today && now?.changes && <BlockNotice block={now.block} changes={now.changes} exercises={state.exercises} />}
                {date <= today && activePlan && now && (
                  <ExerciseRunsNotice planId={activePlan.id} block={now.block} due={now.runs.flatMap((r) => (r.status === 'due' ? [r] : []))} today={today} />
                )}
                {date <= today && now && <p className="block-line">{blockLine(now.block, now.week, now.light)}</p>}
                <h2 id={titleId} className="session-title">
                  {sessions.length > 0 ? 'Outro treino' : 'Sem treino registado'}
                </h2>
                {date > today ? (
                  <p className="muted">Dia futuro. Só podes registar até hoje.</p>
                ) : (
                  <>
                    <p className="muted">
                      {activePlan && next
                        ? <>As séries vêm com o alvo sugerido a partir da última vez. Um toque em <CheckIcon inline /> marca cada série feita.</>
                        : 'Ainda não tens plano de treino. Cria um em Plano de treino, ou regista um treino livre.'}
                    </p>
                    <div className="day-start">
                      {next && (
                        <button type="button" className="primary" disabled={readOnly} onClick={() => start(next)}>
                          Começar {next.name}
                        </button>
                      )}
                      {days
                        .filter((d) => d.id !== next?.id)
                        .map((d) => (
                          <button key={d.id} type="button" className="secondary" disabled={readOnly} onClick={() => start(d)}>
                            {d.name}
                          </button>
                        ))}
                      <button type="button" className="secondary" disabled={readOnly} onClick={() => start(null)}>
                        Treino livre
                      </button>
                    </div>
                  </>
                )}
              </section>
            )}
            <RestBar
              rest={rest}
              name={rest ? nameLookup(state.exercises)(rest.exerciseId) : ''}
              onNudge={(seconds) => setRest(rest && nudge(rest, seconds, wallClock()))}
              onSkip={clearRest}
              onGone={clearRest}
            />
          </>
        )
    }
  }

  return (
    <>
      <h1 className="sr-only">Treino</h1>
      <div className="plan-bar view-bar">
        <nav className="tabs" aria-label="Treino">
          {TABS.map((t) => (
            <button key={t.id} type="button" className="tab" aria-current={t.id === tab ? 'page' : undefined} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
        <SettingsButton />
        <ThemeToggle />
      </div>

      {view()}
    </>
  )
}
