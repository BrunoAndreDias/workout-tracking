import type { BlockState } from '../modules/block-state/index.ts'
import type { VolumeSummary } from '../domain/volume.ts'
import { plural } from './texts.ts'

function lightWeekNote({ position, light, lightExercises, lightWeeks, nextLight }: BlockState): string[] {
  if (light) return ['semana leve']
  if (lightExercises.length > 0) return ['semana leve em alguns exercícios']
  if (position.kind !== 'inBlock') return []
  const next = lightWeeks.find((week) => week > position.week)
  if (next !== undefined) return [`semana leve na ${next}`]
  return nextLight ? ['próxima semana leve'] : []
}

export function blockRowMeta(now: BlockState): string {
  const { block, position } = now
  const where = position.kind === 'inBlock' ? `Semana ${position.week} de ${block.weeks}` : plural(block.weeks, 'semana', 'semanas')
  return [where, ...lightWeekNote(now)].join(' · ')
}

export function muscleSummaryText({ below, above, trained }: VolumeSummary): string {
  if (trained === 0) return 'Sem séries no plano'
  if (below === 0 && above === 0) return 'Tudo na zona'
  if (above === 0) return `${below} abaixo da zona`
  if (below === 0) return `${above} acima da zona`
  return `${below} abaixo da zona · ${above} acima`
}
