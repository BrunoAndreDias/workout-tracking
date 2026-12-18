import { useId } from 'react'
import type { IsoDate } from '../domain/types.ts'
import type { WorkoutPlan } from '../domain/workouts.ts'
import type { WeekDate } from '../modules/home/index.ts'
import { calendarTitle, formatDayNumber, formatLongDate, WEEKDAYS_SHORT } from './format.ts'
import { CheckIcon } from './icons.tsx'
import { plural } from './texts.ts'

interface Props {
  week: readonly WeekDate[]
  sessions: number
  today: IsoDate
  plans: readonly WorkoutPlan[]
  onOpenDate: (date: IsoDate) => void
}

export function WeekStrip({ week, sessions, today, plans, onOpenDate }: Props) {
  const titleId = useId()
  return (
    <section className="home-week" aria-labelledby={titleId}>
      <h3 id={titleId} className="home-label">Esta semana · {plural(sessions, 'treino', 'treinos')}</h3>
      <ol className="card week-strip">
        {week.map(({ date, sessions: held }, i) => {
          const names = held.map((s) => calendarTitle(s, plans))
          const isToday = date === today
          return (
            <li key={date} className="week-date">
              <span className="week-letter" aria-hidden="true">{WEEKDAYS_SHORT[i].charAt(0).toUpperCase()}</span>
              {names.length > 0 ? (
                <button type="button" className={`week-day week-trained${isToday ? ' week-today' : ''}`} aria-label={[formatLongDate(date), ...names].join(', ')} aria-current={isToday ? 'date' : undefined} onClick={() => onOpenDate(date)}>
                  <span className="week-mark"><CheckIcon inline={false} /></span>
                  <span className="week-name" aria-hidden="true">{names.join(' · ')}</span>
                </button>
              ) : (
                <span className={`week-day${isToday ? ' week-today' : ''}`} aria-current={isToday ? 'date' : undefined}>
                  <span className="week-mark" aria-hidden="true">{isToday && formatDayNumber(date)}</span>
                  <span className="week-name" aria-hidden="true">{isToday && 'hoje'}</span>
                  <span className="sr-only">{[formatLongDate(date), ...(isToday ? ['hoje'] : []), 'sem treino'].join(', ')}</span>
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
