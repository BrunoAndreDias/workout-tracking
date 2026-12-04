import { useId, useState } from 'react'
import { isWorkoutSessionId, newId } from '../domain/ids.ts'
import type { IsoDate } from '../domain/types.ts'
import { blockChanges, currentBlock, exerciseRuns, findDay, nextDay } from '../domain/blocks.ts'
import { sessionsBefore, sessionsOn } from '../domain/sessions.ts'
import { daysOf } from '../domain/splits.ts'
import type { BlockPosition } from '../domain/blocks.ts'
import { nameLookup } from '../domain/workouts.ts'
import type { Exercise, WorkoutBlock, WorkoutDay } from '../domain/workouts.ts'
import { DateStepper } from './DateStepper.tsx'
import { EquipmentView } from './EquipmentView.tsx'
import { ExerciseRunsNotice } from './ExerciseRunsNotice.tsx'
import { RecentSessions } from './RecentSessions.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'
import { CheckIcon, PlusIcon } from './icons.tsx'
import { useReadOnly } from './readOnlyContext.ts'
import { sessionTitle } from './format.ts'
import { WorkoutPlanEditor } from './WorkoutPlanEditor.tsx'
import { WorkoutSessionCard } from './WorkoutSessionCard.tsx'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  date: IsoDate
  today: IsoDate
  onDate: (date: IsoDate) => void
}

function blockLine(block: WorkoutBlock, position: BlockPosition | null): string {
  return [block.name, ...(position ? [`semana ${position.week} de ${block.weeks}`] : []), ...(block.light ? ['leve'] : [])].join(' · ')
}

function BlockNotice({ block, previous, exercises }: { block: WorkoutBlock; previous: WorkoutBlock; exercises: readonly Exercise[] }) {
  const { entering, leaving } = blockChanges(previous, block)
  const nameOf = nameLookup(exercises)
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

type Tab = (typeof TABS)[number]['id']

export function WorkoutView({ date, today, onDate }: Props) {
  const { state, dispatch } = useWorkouts()
  const titleId = useId()
  const [tab, setTab] = useState<Tab>('log')
  const [adding, setAdding] = useState(false)
  const readOnly = useReadOnly()
  const sessions = sessionsOn(state.sessions, date)
  const activePlan = state.plans.find((p) => p.id === state.activePlanId)
  const { block, position } = activePlan ? currentBlock(activePlan, state.sessions, date) : { block: undefined, position: null }
  const next = activePlan && nextDay(activePlan, state.sessions, date)
  const days = block ? daysOf(block) : []
  const goTo = (to: IsoDate) => {
    setAdding(false)
    onDate(to)
  }
  const start = (day: WorkoutDay | null) => {
    dispatch({ type: 'startSession', sessionId: newId(isWorkoutSessionId), date, day, light: block?.light ?? false })
    setAdding(false)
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

            {sessions.map((s) => {
              const day = s.workoutDayId === null ? undefined : findDay(state.plans, s.workoutDayId)
              return <WorkoutSessionCard key={s.id} session={s} before={sessionsBefore(state.sessions, s)} day={day} title={sessionTitle(s, state.plans)} />
            })}

            {sessions.length > 0 && !adding ? (
              <button type="button" className="add-session" disabled={readOnly} onClick={() => setAdding(true)}>
                <PlusIcon />
                Outro treino neste dia
              </button>
            ) : (
              <section className="card day-empty" aria-labelledby={titleId}>
                {date <= today && position?.movedFrom && <BlockNotice block={position.block} previous={position.movedFrom} exercises={state.exercises} />}
                {date <= today && activePlan && block && (
                  <ExerciseRunsNotice
                    planId={activePlan.id}
                    block={block}
                    due={exerciseRuns(block, state.sessions, date, position?.week ?? 1).filter((r) => r.due)}
                    today={today}
                  />
                )}
                {date <= today && block && <p className="block-line">{blockLine(block, position)}</p>}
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
        <ThemeToggle />
      </div>

      {view()}
    </>
  )
}
