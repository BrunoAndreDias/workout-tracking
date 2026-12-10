import { useRef, useState } from 'react'
import { addMonths, monthOf, monthWeeks, readsAsCardio, sessionsInMonth } from '../domain/calendar.ts'
import type { IsoDate } from '../domain/types.ts'
import type { WorkoutPlan, WorkoutSession } from '../domain/workouts.ts'
import { formatDayNumber, formatEndFeel, formatLongDate, formatMonthName, formatMonthYear, formatWeekdayDay, sessionTitle, WEEKDAYS_SHORT } from './format.ts'
import { ChevronIcon } from './icons.tsx'
import { Panel } from './Panel.tsx'
import { CARDIO } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  date: IsoDate
  today: IsoDate
  onPick: (date: IsoDate) => void
  onClose: () => void
}

const calendarTitle = (session: WorkoutSession, plans: readonly WorkoutPlan[]) => (readsAsCardio(session) ? CARDIO : sessionTitle(session, plans))

const sessionLine = (session: WorkoutSession, plans: readonly WorkoutPlan[]) =>
  [calendarTitle(session, plans), formatEndFeel(session)].filter((part) => part !== null).join(' · ')

export function CalendarPanel({ date, today, onPick, onClose }: Props) {
  const { state } = useWorkouts()
  const [month, setMonth] = useState(() => monthOf(date))
  const nextMonth = useRef<HTMLButtonElement>(null)
  const byDate = sessionsInMonth(state.sessions, month)
  const title = formatMonthYear(month)
  const logged = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b))

  const head = (
    <div className="calendar-nav">
      <button type="button" className="icon-btn" aria-label="Mês anterior" onClick={() => setMonth(addMonths(month, -1))}>
        <ChevronIcon left />
      </button>
      {month !== monthOf(today) && (
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setMonth(monthOf(today))
            nextMonth.current?.focus()
          }}
        >
          Este mês
        </button>
      )}
      <button ref={nextMonth} type="button" className="icon-btn" aria-label="Mês seguinte" onClick={() => setMonth(addMonths(month, 1))}>
        <ChevronIcon left={false} />
      </button>
    </div>
  )

  return (
    <Panel eyebrow="Calendário" title={title} onClose={onClose} head={head} onEscape={null}>
      <div className="panel-body calendar">
        <table className="calendar-grid" aria-label={title}>
          <thead>
            <tr>
              {WEEKDAYS_SHORT.map((d) => (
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
                        aria-label={[formatLongDate(d), ...(byDate.get(d) ?? []).map((s) => sessionLine(s, state.plans))].join(', ')}
                        aria-current={d === today ? 'date' : undefined}
                        aria-pressed={d === date}
                        disabled={d > today}
                        onClick={() => onPick(d)}
                      >
                        <span className="calendar-number">{formatDayNumber(d)}</span>
                        {byDate.get(d)?.map((s) => (
                          <span key={s.id} className="calendar-mark">{calendarTitle(s, state.plans)}</span>
                        ))}
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <section className="calendar-sessions" aria-label={`Treinos de ${formatMonthName(month)}`}>
          {logged.length === 0 ? (
            <p className="muted">Sem treinos neste mês.</p>
          ) : (
            <ul>
              {logged.flatMap(([d, sessions]) =>
                sessions.map((s) => (
                  <li key={s.id}>
                    <button type="button" className="calendar-session" onClick={() => onPick(d)}>
                      <span className="calendar-session-date">{formatWeekdayDay(d)}</span>
                      <span>{sessionLine(s, state.plans)}</span>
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
