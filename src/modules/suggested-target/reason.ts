const SEPARATOR = '\n'

interface TargetReason {
  readonly change: string | null
  readonly last: string | null
}

export function saveReason({ change, last }: { readonly change: string; readonly last: string }): string {
  return change + SEPARATOR + last
}

export function readReason(saved: string): TargetReason {
  const at = saved.indexOf(SEPARATOR)
  if (at < 0) return { change: saved, last: null }
  return { change: saved.slice(0, at) || null, last: saved.slice(at + SEPARATOR.length) || null }
}

export interface LastSession {
  readonly kg: number | null
  readonly reps: readonly number[]
}

const LAST_LINE = /^Última (?:peso corporal|([\d\s,]+) kg) × (\d+(?:\/\d+)*)$/u

export function readLast(last: string): LastSession | null {
  const match = LAST_LINE.exec(last)
  if (!match) return null
  const [, kg, reps = ''] = match
  return { kg: kg === undefined ? null : Number(kg.replace(/\s/gu, '').replace(',', '.')), reps: reps.split('/').map(Number) }
}

const REASON_WORDS: readonly (readonly [RegExp, string])[] = [
  [/^Dor \d/u, 'Dor'],
  [/^Semana leve/u, 'Semana leve'],
  [/^Volta ao alvo/u, 'Volta ao alvo'],
  [/^Novo alvo/u, 'Novo alvo'],
  [/^Chegou à falha/u, 'Falha'],
  [/^Mais duro do que o alvo/u, 'Mais duro'],
  [/^Sobraram repetições/u, 'Mais reps'],
  [/^Sobram repetições/u, 'Sobe'],
  [/^Com este esforço/u, 'Desce'],
  [/^Se o próximo treino/u, 'Aviso'],
]

export const reasonWord = (change: string): string => REASON_WORDS.find(([starts]) => starts.test(change))?.[1] ?? 'Porquê'
