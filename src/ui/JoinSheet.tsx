import { useState } from 'react'
import { ROLE_LABEL } from '../domain/splits.ts'
import type { ExerciseId } from '../domain/types.ts'
import { ROLES } from '../domain/workouts.ts'
import type { Role } from '../domain/workouts.ts'
import type { ExerciseRow } from '../modules/workout-session/sessionCard.ts'
import { formatFigures } from './format.ts'
import { Panel } from './Panel.tsx'
import { plural, SUPERSET } from './texts.ts'

interface Props {
  withNames: readonly string[]
  candidates: readonly ExerciseRow[]
  onJoin: (exerciseIds: readonly ExerciseId[]) => void
  onClose: () => void
}

const ROLE_PLURAL: { readonly [R in Role]: string } = { main: 'Principais', secondary: 'Secundários', isolation: 'Isolamentos', abs: 'Abs' }

const OTHERS = 'Outros'

interface Group {
  readonly key: string
  readonly title: string
  readonly shortcut: string
  readonly rows: readonly ExerciseRow[]
}

function groupsOf(candidates: readonly ExerciseRow[]): readonly Group[] {
  const roles = ROLES.flatMap((role) => {
    const rows = candidates.filter((lift) => lift.role === role)
    return rows.length > 0 ? [{ key: role, title: ROLE_LABEL[role], shortcut: ROLE_PLURAL[role], rows }] : []
  })
  const others = candidates.filter((lift) => lift.role === null)
  return others.length > 0 ? [...roles, { key: 'others', title: OTHERS, shortcut: OTHERS, rows: others }] : roles
}

const listed = (names: readonly string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`)

export function JoinSheet({ withNames, candidates, onJoin, onClose }: Props) {
  const [picked, setPicked] = useState<ReadonlySet<ExerciseId>>(() => new Set())
  const groups = groupsOf(candidates)
  const toggleAll = (rows: readonly ExerciseRow[]) =>
    setPicked((now) => {
      const next = new Set(now)
      const all = rows.every((lift) => now.has(lift.exerciseId))
      for (const lift of rows) {
        if (all) next.delete(lift.exerciseId)
        else next.add(lift.exerciseId)
      }
      return next
    })
  const everyone = [{ key: 'all', shortcut: 'Tudo o que falta', rows: candidates }, ...groups]
  const ordered = candidates.filter((lift) => picked.has(lift.exerciseId)).map((lift) => lift.exerciseId)
  const head = <p className="join-intro">Com {listed(withNames)}. Fazes um a seguir ao outro e descansas no fim da ronda.</p>
  return (
    <Panel eyebrow={SUPERSET} title="Fazer em conjunto" head={head} onClose={onClose} onEscape={null}>
      <div className="panel-body join-sheet">
        <div className="join-shortcuts" role="group" aria-label="Escolher vários">
          {everyone.map(({ key, shortcut, rows }) => (
            <button key={key} type="button" className="join-shortcut" aria-pressed={rows.every((lift) => picked.has(lift.exerciseId))} onClick={() => toggleAll(rows)}>
              {shortcut} · {rows.length}
            </button>
          ))}
        </div>
        {groups.map(({ key, title, rows }) => (
          <section key={key} className="join-group" aria-label={title}>
            <h3 className="join-group-title">{title}</h3>
            {rows.map((lift) => {
              const next = lift.sets.find((set) => !set.done)
              const figures = next ? formatFigures(next) : null
              const pending = lift.sets.filter((set) => !set.done).length
              return (
                <label key={lift.exerciseId} className={picked.has(lift.exerciseId) ? 'join-row join-row-on' : 'join-row'}>
                  <input type="checkbox" className="join-box" checked={picked.has(lift.exerciseId)} onChange={() => toggleAll([lift])} />
                  <span className="join-text">
                    <span className="join-name">{lift.name}</span>
                    <span className="join-sub">{[plural(pending, 'série', 'séries'), figures].filter((part) => part !== null).join(' · ')}</span>
                  </span>
                </label>
              )
            })}
          </section>
        ))}
      </div>
      <div className="join-foot">
        <button type="button" className="primary join-go" disabled={ordered.length === 0} onClick={() => onJoin(ordered)}>
          {ordered.length === 0 ? 'Juntar exercícios' : `Juntar ${plural(ordered.length, 'exercício', 'exercícios')}`}
        </button>
      </div>
    </Panel>
  )
}
