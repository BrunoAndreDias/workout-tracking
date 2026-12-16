import { useId } from 'react'
import type { IsoDate } from '../domain/types.ts'
import { homeFigures } from '../modules/home/index.ts'
import type { LightWeekOnHome, TodayOnHome } from '../modules/home/index.ts'
import { formatDayMonth, sessionTitle } from './format.ts'
import { ChevronIcon } from './icons.tsx'
import { plural } from './texts.ts'
import { useWorkouts } from './workoutStoreContext.ts'

interface Props {
  today: IsoDate
  onOpenLog: () => void
  onOpenPlan: () => void
}

function todayLine(today: TodayOnHome): string {
  switch (today.kind) {
    case 'logged':
      return 'Treino registado'
    case 'next':
      return `Próximo: ${today.day.name}`
    case 'none':
      return 'Sem treino registado'
  }
}

function lightWeekLine(lightWeek: LightWeekOnHome): string | null {
  switch (lightWeek?.kind) {
    case undefined:
      return null
    case 'during':
      return 'Semana leve'
    case 'before':
      return `Semana ${lightWeek.week} de ${lightWeek.weeks} · próxima semana leve`
  }
}

export function HomeView({ today, onOpenLog, onOpenPlan }: Props) {
  const { state } = useWorkouts()
  const todayId = useId()
  const figures = homeFigures(state, today)
  const last = figures.lastSession
  const lightWeek = figures.today.kind === 'next' ? lightWeekLine(figures.today.lightWeek) : null
  return (
    <>
      <h2 className="workout-plan-title">Olá</h2>
      <section className="card home-card" aria-labelledby={todayId}>
        <p id={todayId} className="muted">Hoje</p>
        <h3 className="session-title">{todayLine(figures.today)}</h3>
        {lightWeek && <p className="muted">{lightWeek}</p>}
        <button type="button" className="primary" onClick={onOpenLog}>
          Abrir o registo
        </button>
      </section>
      <dl className="home-tiles">
        <div className="tile">
          <dt>Esta semana</dt>
          <dd>
            <strong>{plural(figures.sessionsThisWeek, 'treino', 'treinos')}</strong>
          </dd>
        </div>
        <div className="tile">
          <dt>Último treino</dt>
          <dd>
            <strong>{last ? sessionTitle(last, state.plans) : '—'}</strong>
            {last && <span className="tile-sub">{formatDayMonth(last.date)}</span>}
          </dd>
        </div>
      </dl>
      {figures.activePlan && (
        <button type="button" className="card home-link" onClick={onOpenPlan}>
          <span>
            <span className="muted">Plano ativo</span>
            <strong>{figures.activePlan.name}</strong>
          </span>
          <ChevronIcon left={false} />
        </button>
      )}
    </>
  )
}
