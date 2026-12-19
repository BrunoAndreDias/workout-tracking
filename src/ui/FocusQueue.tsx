import { ROLE_LABEL } from '../domain/splits.ts'
import type { ExerciseId } from '../domain/types.ts'
import type { CardRow } from '../modules/workout-session/sessionCard.ts'
import type { FocusPick, FocusQueue as Queue, SupersetGroup, UpNext } from '../modules/workout-session/sessionFocus.ts'
import { pickOf } from '../modules/workout-session/sessionFocus.ts'
import { formatSetsRun } from './format.ts'
import { CheckIcon } from './icons.tsx'
import { CARDIO, plural, SUPERSET } from './texts.ts'

interface Props {
  queue: Queue
  onPick: (pick: FocusPick) => void
  onOpenSheet: (exerciseId: ExerciseId) => void
}

export function FocusQueue({ queue, onPick, onOpenSheet }: Props) {
  const { upNext, finished } = queue
  return (
    <>
      {upNext.length > 0 && (
        <section className="focus-queue" aria-labelledby="focus-up-next">
          <div className="focus-queue-head">
            <h3 id="focus-up-next" className="focus-queue-title">A seguir</h3>
            <span className="focus-queue-hint">toca para fazer agora</span>
          </div>
          <ul className="focus-queue-list">
            {upNext.map((row, index) => (
              <li key={rowKey(row)}>
                {row.kind === 'superset' ? (
                  <SupersetRows group={row} first={index === 0} onPick={onPick} />
                ) : (
                  <button type="button" className={index === 0 ? 'queue-row queue-row-first' : 'queue-row'} data-exercise-id={row.kind === 'exercise' ? row.exercise.exerciseId : undefined} onClick={() => onPick(pickOf(row))}>
                    <span className="queue-ring" aria-hidden="true" />
                    <UpNextRow row={row} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {finished.length > 0 && (
        <section className="focus-queue" aria-labelledby="focus-finished">
          <div className="focus-queue-head">
            <h3 id="focus-finished" className="focus-queue-title">Feitos</h3>
          </div>
          <ul className="focus-queue-list">
            {finished.map((row) => (
              <li key={rowKey(row)}>
                <button type="button" className="queue-row queue-row-done" data-exercise-id={row.kind === 'exercise' ? row.exercise.exerciseId : undefined} onClick={() => (row.kind === 'exercise' ? onOpenSheet(row.exercise.exerciseId) : onPick(pickOf(row)))}>
                  <span className="queue-tick" aria-hidden="true">
                    <CheckIcon inline />
                  </span>
                  <FinishedRow row={row} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

const rowKey = (row: UpNext): string => (row.kind === 'cardio' ? 'cardio' : row.kind === 'superset' ? `superset-${row.rows.map((lift) => lift.exerciseId).join('+')}` : row.exercise.exerciseId)

function SupersetRows({ group, first, onPick }: { group: SupersetGroup; first: boolean; onPick: (pick: FocusPick) => void }) {
  const [lead] = group.rows
  return (
    <button type="button" className={first ? 'queue-row queue-group queue-row-first' : 'queue-row queue-group'} data-exercise-id={lead?.exerciseId} onClick={() => onPick(group.pick)}>
      <span className="queue-ring" aria-hidden="true" />
      <span className="queue-text">
        <span className="queue-name">{SUPERSET} · {group.rows.length} exercícios</span>
        {group.rows.map((lift) => (
          <span key={lift.exerciseId} className="queue-sub">
            {lift.name} · {plural(lift.sets.filter((set) => !set.done).length, 'série', 'séries')}
          </span>
        ))}
      </span>
    </button>
  )
}

function UpNextRow({ row }: { row: CardRow }) {
  if (row.kind === 'cardio') {
    return (
      <>
        <span className="queue-text">
          <span className="queue-name">{CARDIO}</span>
        </span>
        <span className="queue-state">{row.cardio.minutes === null ? 'sem minutos' : `${row.cardio.minutes} min`}</span>
      </>
    )
  }
  const { name, role, sets, done } = row.exercise
  const started = done > 0
  return (
    <>
      <span className="queue-text">
        <span className="queue-name">{name}</span>
        {role !== null && <span className="queue-sub">{ROLE_LABEL[role]}</span>}
      </span>
      <span className="queue-state">{started ? `${done}/${sets.length} · a meio` : `${sets.length} ${sets.length === 1 ? 'série' : 'séries'}`}</span>
    </>
  )
}

function FinishedRow({ row }: { row: CardRow }) {
  if (row.kind === 'cardio') {
    return (
      <span className="queue-text">
        <span className="queue-name">{CARDIO}</span>
        <span className="queue-sub">{row.cardio.minutes ?? 0} min</span>
      </span>
    )
  }
  const { name, sets } = row.exercise
  return (
    <span className="queue-text">
      <span className="queue-name">{name}</span>
      <span className="queue-sub">{sets.length === 0 ? 'sem séries' : formatSetsRun(sets)}</span>
    </span>
  )
}
