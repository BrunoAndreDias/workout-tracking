import { useState } from 'react'
import { addMonths, monthOf, monthWeeks, sessionsInMonth } from '../domain/calendar.ts'
import { fromIsoDate, weekdayOf } from '../domain/dates.ts'
import { ratingWord } from '../domain/rating.ts'
import type { IsoDate } from '../domain/types.ts'
import type { WorkoutSession, WorkoutState } from '../domain/workouts.ts'
import { formatLongDate, sessionTitle } from './format.ts'
import { ChevronIcon } from './icons.tsx'
import { Panel } from './Panel.tsx'

interface Props {
  state: WorkoutState
  date: IsoDate
  today: IsoDate
  onPick: (date: IsoDate) => void
  onClose: () => void
}

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'] as const
const monthName = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' })
const monthOnly = new Intl.DateTimeFormat('pt-PT', { month: 'long' })
const capitalised = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const sessionLine = (session: WorkoutSession, state: WorkoutState) =>
  [sessionTitle(session, state.plans), ...(session.feel === undefined ? [] : [`no fim: ${ratingWord(session.feel)}`])].join(' · ')

export function CalendarPanel({ state, date, today, onPick, onClose }: Props) {
  const [month, setMonth] = useState(() => monthOf(date))
  const byDate = sessionsInMonth(state.sessions, month)
  const title = capitalised(monthName.format(fromIsoDate(month)))
  const logged = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b))

  const head = (
    <div className="calendar-nav">
      <button type="button" className="icon-btn" aria-label="Mês anterior" onClick={() => setMonth(addMonths(month, -1))}>
        <ChevronIcon left />
      </button>
      {month !== monthOf(today) && (
        <button type="button" className="link-btn" onClick={(e) => {
            e.currentTarget.closest<HTMLElement>('[role="dialog"]')?.focus()
            setMonth(monthOf(today))
          }}>
          Este mês
        </button>
      )}
      <button type="button" className="icon-btn" aria-label="Mês seguinte" onClick={() => setMonth(addMonths(month, 1))}>
        <ChevronIcon left={false} />
      </button>
    </div>
  )

  return (
    <Panel eyebrow="Calendário" title={title} onClose={onClose} head={head}>
      <div className="panel-body calendar">
        <table className="calendar-grid" aria-label={title}>
          <thead>
            <tr>
              {WEEKDAYS.map((d) => (
                <th key={d} scope="col">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {monthWeeks(month).map((week) => (
              <tr key={week.find((d) => d !== null)}>
                {week.map((d, i) => (
                  <td key={d ?? `empty-${i}`}>
                    {d !== null && (
                      <button
                        type="button"
                        className={`calendar-day${byDate.has(d) ? ' has-session' : ''}`}
                        aria-label={[formatLongDate(d), ...(byDate.get(d) ?? []).map((s) => sessionLine(s, state))].join(', ')}
                        aria-current={d === today ? 'date' : undefined}
                        aria-pressed={d === date}
                        disabled={d > today}
                        onClick={() => onPick(d)}
                      >
                        <span className="calendar-number">{Number(d.slice(8))}</span>
                        {byDate.get(d)?.map((s) => (
                          <span key={s.id} className="calendar-mark">{sessionTitle(s, state.plans)}</span>
                        ))}
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <section className="calendar-sessions" aria-label={`Treinos de ${monthOnly.format(fromIsoDate(month))}`}>
          {logged.length === 0 ? (
            <p className="muted">Sem treinos neste mês.</p>
          ) : (
            <ul>
              {logged.flatMap(([d, sessions]) =>
                sessions.map((s) => (
                  <li key={s.id}>
                    <button type="button" className="calendar-session" onClick={() => onPick(d)}>
                      <span className="calendar-session-date">{`${WEEKDAYS[weekdayOf(d)]}, ${Number(d.slice(8))}`}</span>
                      <span>{sessionLine(s, state)}</span>
                    </button>
                  </li>
                )),
              )}
            </ul>
          )}
        </section>
      </div>
    </Panel>
  )
}
