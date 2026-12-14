let intlFormats: { readonly decimal: Intl.NumberFormat; readonly oneDecimal: Intl.NumberFormat } | undefined

const intl = () =>
  (intlFormats ??= {
    decimal: new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2, useGrouping: false }),
    oneDecimal: new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false }),
  })

const PLAIN_DECIMAL = /^(\d+)(?:\.(\d+))?$/

const signOf = (n: number) => (n < 0 || Object.is(n, -0) ? '-' : '')

function roundedDigits(n: number, places: number): { readonly whole: string; readonly fraction: string } | null {
  const match = PLAIN_DECIMAL.exec(String(Math.abs(n)))
  if (match === null) return null
  const [, whole = '', fraction = ''] = match
  if (fraction.length <= places) return { whole, fraction }
  const up = fraction.charAt(places) >= '5' ? 1n : 0n
  const digits = (BigInt(whole + fraction.slice(0, places)) + up).toString().padStart(places + 1, '0')
  return { whole: digits.slice(0, -places), fraction: digits.slice(-places) }
}

export const MAX_TYPED = 9999

export const roundKg = (kg: number) => Math.round(kg * 100) / 100

export function decimalText(n: number): string {
  const digits = roundedDigits(n, 2)
  if (digits === null) return intl().decimal.format(n)
  const fraction = digits.fraction.replace(/0+$/, '')
  return `${signOf(n)}${digits.whole}${fraction === '' ? '' : `,${fraction}`}`
}

export const kgText = (kg: number) => `${decimalText(kg)} kg`

export function ratioText(ratio: number): string {
  const digits = roundedDigits(ratio, 1)
  if (digits === null) return intl().oneDecimal.format(ratio)
  return `${signOf(ratio)}${digits.whole},${digits.fraction.padEnd(1, '0')}`
}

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
