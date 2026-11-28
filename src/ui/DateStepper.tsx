import { useState } from 'react'
import { addDays } from '../domain/dates.ts'
import type { IsoDate } from '../domain/types.ts'
import type { WorkoutState } from '../domain/workouts.ts'
import { CalendarPanel } from './CalendarPanel.tsx'
import { formatLongDate } from './format.ts'
import { CalendarIcon, ChevronIcon } from './icons.tsx'

interface Props {
  state: WorkoutState
  date: IsoDate
  today: IsoDate
  onDate: (date: IsoDate) => void
  label: string
}

export function DateStepper({ state, date, today, onDate, label }: Props) {
  const [calendar, setCalendar] = useState(false)
  return (
    <section className="card date-stepper" aria-label={label}>
      <button type="button" className="icon-btn" aria-label="Dia anterior" onClick={() => onDate(addDays(date, -1))}>
        <ChevronIcon left />
      </button>
      <div className="date-stepper-title">
        <h2 className="cal-title">
          <button type="button" className="date-open" aria-haspopup="dialog" aria-label={`${formatLongDate(date)}, abrir calendário`} onClick={() => setCalendar(true)}>
            <span className="date-title">{formatLongDate(date)}</span>
            <CalendarIcon />
          </button>
        </h2>
        {date !== today && (
          <button type="button" className="link-btn" onClick={() => onDate(today)}>
            Voltar a hoje
          </button>
        )}
      </div>
      <button type="button" className="icon-btn" aria-label="Dia seguinte" disabled={date >= today} onClick={() => onDate(addDays(date, 1))}>
        <ChevronIcon left={false} />
      </button>
      {calendar && (
        <CalendarPanel
          state={state}
          date={date}
          today={today}
          onClose={() => setCalendar(false)}
          onPick={(picked) => {
            setCalendar(false)
            onDate(picked)
          }}
        />
      )}
    </section>
  )
}
