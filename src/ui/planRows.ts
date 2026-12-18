import { lightWeeksOf } from '../modules/block-state/index.ts'
import type { BlockState } from '../modules/block-state/index.ts'
import type { VolumeSummary } from '../domain/volume.ts'
import { plural } from './texts.ts'

function lightWeekNote({ position, light, nextLight }: BlockState): string[] {
  if (light) return ['semana leve']
  if (position.kind !== 'inBlock') return []
  const next = lightWeeksOf(position.block).find((week) => week > position.week)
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
