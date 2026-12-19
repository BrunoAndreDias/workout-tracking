import { useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { decimalText } from '../domain/numbers.ts'
import type { IsoDate, WorkoutDayId } from '../domain/types.ts'
import { knownNames } from '../domain/workouts.ts'
import type { Exercise, WorkoutBlock, WorkoutDay } from '../domain/workouts.ts'
import { blockState } from '../modules/block-state/index.ts'
import type { BlockChange, BlockState } from '../modules/block-state/index.ts'
import { startPreview } from '../modules/start-picker/index.ts'
import type { ChangedTarget, TargetChange } from '../modules/start-picker/index.ts'
import { ExerciseRunsNotice } from './ExerciseRunsNotice.tsx'
import { formatLoad } from './format.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { plural, startTitle } from './texts.ts'
import { useSettings } from './settingsContext.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  date: IsoDate
  today: IsoDate
  className: string
  labelId: string
  lead: ReactNode
  titleId: string
  level: 2 | 3
  onStart: (day: WorkoutDay | null) => void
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

const NO_PLAN_TEXT = 'Ainda não tens plano de treino. Cria um em Plano de treino, ou regista um treino livre.'

function lightWeekNote({ light, lightExercises, nextLight }: BlockState): string[] {
  if (light) return ['semana leve']
  if (lightExercises.length > 0) return ['semana leve em alguns exercícios']
  return nextLight ? ['próxima semana leve'] : []
}

function blockLine(now: BlockState): string {
  const { block, position } = now
  const week = position.kind === 'inBlock' ? [`semana ${position.week} de ${block.weeks}`] : []
  return [block.name, ...week, ...lightWeekNote(now)].join(' · ')
}

function sinceText(since: number | null): string {
  if (since === null) return 'ainda não'
  if (since === 0) return 'hoje'
  return since === 1 ? 'ontem' : `há ${since} dias`
}

const sign = (by: number) => (by > 0 ? '+' : '−')

function ChangeBadge({ change }: { change: TargetChange }) {
  const by = Math.abs(change.by)
  switch (change.kind) {
    case 'kg':
      return (
        <span className="lift-badge start-row-change">
          {sign(change.by)}{decimalText(by)}<span className="sr-only"> kg</span>
        </span>
      )
    case 'reps':
      return <span className="lift-badge start-row-change">{sign(change.by)}{by === 1 ? '1 rep' : `${by} reps`}</span>
  }
}

function changedValue({ target, change }: ChangedTarget): string {
  if (change.kind === 'kg' && target.kg !== null) return `${decimalText(target.kg)} kg`
  return formatLoad(target.kg, target.reps)
}

function Row({ row, name }: { row: ChangedTarget; name: string }) {
  return (
    <li className="start-row">
      <span className="start-row-name">{name}</span>
      <strong className="start-row-target">{changedValue(row)}</strong>
      <ChangeBadge change={row.change} />
    </li>
  )
}

function restText({ exercises, sameAsLast }: { exercises: number; sameAsLast: boolean }): string {
  return sameAsLast ? `+ ${plural(exercises, 'exercício igual', 'exercícios iguais')} à última vez` : `+ ${plural(exercises, 'exercício', 'exercícios')}`
}

export function StartPicker({ date, today, className, labelId, lead, titleId, level, onStart }: Props) {
  const { state } = useWorkouts()
  const { state: { progression } } = useSettings()
  const readOnly = useReadOnly()
  const otherId = useId()
  const startButton = useRef<HTMLButtonElement>(null)
  const [chosen, setChosen] = useState<WorkoutDayId | null>(null)
  const activePlan = state.plans.find((p) => p.id === state.activePlanId)
  const now = activePlan && blockState(activePlan, state.sessions, date)
  const Title = level === 2 ? 'h2' : 'h3'
  const sessionsOnDate = state.sessions.filter((s) => s.date === date).length
  if (!now) {
    return (
      <section className={className} aria-labelledby={labelId}>
        {lead}
        <Title id={titleId} className="session-title">{startTitle(sessionsOnDate)}</Title>
        <p className="muted">{NO_PLAN_TEXT}</p>
        <div className="day-start">
          <button type="button" className="secondary" disabled={readOnly} onClick={() => onStart(null)}>
            Treino livre
          </button>
        </div>
      </section>
    )
  }
  const selected = now.days.find((d) => d.day.id === chosen) ?? now.days.find((d) => d.day.id === now.selectedDay.id) ?? now.days[0]
  const at = now.days.indexOf(selected)
  const others = [...now.days.slice(at + 1), ...now.days.slice(0, at)]
  const preview = startPreview(state, selected.day.id, date, progression)
  const nameOf = knownNames(state.exercises)
  const pick = (dayId: WorkoutDayId) => {
    setChosen(dayId)
    startButton.current?.focus()
  }
  const meta = preview && [sinceText(selected.since), plural(preview.exercises, 'exercício', 'exercícios'), plural(preview.sets, 'série', 'séries'), ...(preview.cardioMinutes === null ? [] : [`Cardio ${preview.cardioMinutes} min`])]
  return (
    <>
      <section className={className} aria-labelledby={labelId}>
        {now.position.kind === 'inBlock' && now.position.entered && <BlockNotice block={now.block} changes={now.position.entered.changes} exercises={state.exercises} />}
        {activePlan && <ExerciseRunsNotice plan={activePlan} block={now.block} due={now.runs.flatMap((r) => (r.status === 'due' ? [r] : []))} today={today} />}
        {lead}
        <Title id={titleId} className={sessionsOnDate > 0 ? 'start-again' : 'sr-only'}>
          {startTitle(sessionsOnDate)}
        </Title>
        <p className="start-day-name">{selected.day.name}</p>
        {meta && <p className="muted start-meta">{meta.join(' · ')}</p>}
        <p className="block-line">{blockLine(now)}</p>
        {preview && preview.changed.length > 0 && (
          <ul className="start-rows" aria-label="Alvos que mudam">
            {preview.changed.map((row) => (
              <Row key={row.exerciseId} row={row} name={nameOf(row.exerciseId)} />
            ))}
          </ul>
        )}
        {preview?.rest && <p className="muted start-more">{restText(preview.rest)}</p>}
        <div className="day-start">
          <button ref={startButton} type="button" className="primary" disabled={readOnly} onClick={() => onStart(selected.day)}>
            Começar {selected.day.name}
          </button>
        </div>
      </section>
      <section className="start-other" aria-labelledby={otherId}>
        <Title id={otherId} className="home-label">Outro dia</Title>
        <div className="start-chips">
          {others.length > 0 && (
            <div className="start-chip-group" role="group" aria-label="Dia de treino">
              {others.map(({ day, since }) => (
                <button key={day.id} type="button" className="start-chip" disabled={readOnly} onClick={() => pick(day.id)}>
                  <span className="start-chip-name">{day.name}</span> <span className="start-chip-since">{sinceText(since)}</span>
                </button>
              ))}
            </div>
          )}
          <button type="button" className="start-chip" disabled={readOnly} onClick={() => onStart(null)}>
            Treino livre
          </button>
        </div>
      </section>
    </>
  )
}
