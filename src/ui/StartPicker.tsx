import { useState } from 'react'
import { decimalText, kgText, rangeText } from '../domain/numbers.ts'
import type { IsoDate, WorkoutDayId } from '../domain/types.ts'
import { knownNames } from '../domain/workouts.ts'
import type { WorkoutDay } from '../domain/workouts.ts'
import { blockState } from '../modules/block-state/index.ts'
import type { BlockState } from '../modules/block-state/index.ts'
import { startPreview } from '../modules/start-picker/index.ts'
import type { ChangeSinceLast, PreviewRow } from '../modules/start-picker/index.ts'
import { useReadOnly } from './readOnlyContext.ts'
import { plural, startTitle } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  date: IsoDate
  titleId: string
  level: 2 | 3
  onStart: (day: WorkoutDay | null) => void
}

const NO_PLAN_TEXT = 'Ainda não tens plano de treino. Cria um em Plano de treino, ou regista um treino livre.'

function lightWeekNote({ light, nextLight }: BlockState): string[] {
  if (light) return ['semana leve']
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

function changeText(change: ChangeSinceLast): string {
  switch (change.kind) {
    case 'same':
      return 'igual'
    case 'kg':
      return `${change.by > 0 ? '+' : '−'}${kgText(Math.abs(change.by))}`
    case 'reps':
      return `${change.by > 0 ? '+' : '−'}${Math.abs(change.by) === 1 ? '1 rep' : `${Math.abs(change.by)} reps`}`
  }
}

function targetText({ kg, reps }: { kg: number | null; reps: number }): string {
  return kg === null ? `${reps} reps` : `${decimalText(kg)} kg × ${reps}`
}

function Row({ row, name }: { row: PreviewRow; name: string }) {
  return (
    <li className="start-row">
      <span className="start-row-name">{name}</span>
      <span className="start-row-plan">{row.sets} × {rangeText(row.reps)}</span>
      {row.target && (
        <span className="start-row-target">
          {targetText(row.target)}
          {row.change && <span className="start-row-change"> · {changeText(row.change)}</span>}
        </span>
      )}
    </li>
  )
}

export function StartPicker({ date, titleId, level, onStart }: Props) {
  const { state } = useWorkouts()
  const readOnly = useReadOnly()
  const [chosen, setChosen] = useState<WorkoutDayId | null>(null)
  const activePlan = state.plans.find((p) => p.id === state.activePlanId)
  const now = activePlan && blockState(activePlan, state.sessions, date)
  const Title = level === 2 ? 'h2' : 'h3'
  const sessionsOnDate = state.sessions.filter((s) => s.date === date).length
  // With the plan's day buttons shown the title says nothing new; it stays as the region's name for screen readers.
  const titleShown = !now || sessionsOnDate > 0
  const title = (
    <Title id={titleId} className={titleShown ? 'session-title' : 'sr-only'}>
      {startTitle(sessionsOnDate)}
    </Title>
  )
  const free = (
    <button type="button" className={now ? 'link-btn' : 'secondary'} disabled={readOnly} onClick={() => onStart(null)}>
      Treino livre
    </button>
  )
  if (!now) {
    return (
      <>
        {title}
        <p className="muted">{NO_PLAN_TEXT}</p>
        <div className="day-start">{free}</div>
      </>
    )
  }
  const selected = now.days.find((d) => d.day.id === chosen)?.day ?? now.selectedDay
  const preview = startPreview(state, selected.id, date)
  const nameOf = knownNames(state.exercises)
  const more = preview?.more
  return (
    <>
      <p className="block-line">{blockLine(now)}</p>
      {title}
      <div className="day-grid" role="group" aria-label="Dia de treino">
        {now.days.map(({ day, since }) => (
          <button key={day.id} type="button" className="day-pick" aria-pressed={day.id === selected.id} disabled={readOnly} onClick={() => setChosen(day.id)}>
            <span className="day-pick-name">{day.name}</span> <span className="day-pick-since">{sinceText(since)}</span>
          </button>
        ))}
      </div>
      {preview && (
        <div className="start-preview">
          <ul className="start-rows">
            {preview.rows.map((row) => (
              <Row key={row.exerciseId} row={row} name={nameOf(row.exerciseId)} />
            ))}
          </ul>
          {more && (
            <p className="muted start-more">
              {[
                more.exercises > 0 ? `+ ${plural(more.exercises, 'exercício', 'exercícios')} · ${plural(more.sets, 'série', 'séries')} no total` : null,
                more.cardioMinutes === null ? null : `Cardio ${more.cardioMinutes} min`,
              ]
                .filter((part) => part !== null)
                .join(' · ')}
            </p>
          )}
        </div>
      )}
      <div className="day-start">
        <button type="button" className="primary" disabled={readOnly} onClick={() => onStart(selected)}>
          Começar {selected.name}
        </button>
        {free}
      </div>
    </>
  )
}
