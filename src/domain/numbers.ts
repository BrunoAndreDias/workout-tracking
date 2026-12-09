const decimal = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2, useGrouping: false })
const oneDecimal = new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false })

export const MAX_TYPED = 9999

export const roundKg = (kg: number) => Math.round(kg * 100) / 100

export const decimalText = (n: number) => decimal.format(n)

export const kgText = (kg: number) => `${decimalText(kg)} kg`

export const ratioText = (ratio: number) => oneDecimal.format(ratio)

export const rangeText = ({ min, max }: { readonly min: number; readonly max: number }) => (min === max ? `${min}` : `${min}–${max}`)

const DECIMAL = /^(\d+([.,]\d*)?|[.,]\d+)$/
const INTEGER = /^\d+$/

export type Typed<T> = { readonly kind: 'empty' } | { readonly kind: 'invalid' } | { readonly kind: 'value'; readonly value: T }

const EMPTY = { kind: 'empty' } as const satisfies Typed<never>
export const INVALID = { kind: 'invalid' } as const satisfies Typed<never>

export function parseTyped(raw: string, allowDecimals: boolean, min: number, max: number): Typed<number> {
  const text = raw.trim()
  if (text === '') return EMPTY
  if (!(allowDecimals ? DECIMAL : INTEGER).test(text)) return INVALID
  const value = roundKg(Number(text.replace(',', '.')))
  return value >= min && value <= max ? { kind: 'value', value } : INVALID
}
