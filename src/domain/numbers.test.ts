import { describe, expect, it } from 'vitest'
import { decimalText, kgText, MAX_TYPED, parseTyped, rangeText, ratioText } from './numbers.ts'

describe('kg text', () => {
  it('shows up to two decimals, trimmed, with a comma', () => {
    expect(decimalText(60)).toBe('60')
    expect(decimalText(62.5)).toBe('62,5')
    expect(decimalText(61.25)).toBe('61,25')
    expect(decimalText(1250)).toBe('1250')
    expect(kgText(63.75)).toBe('63,75 kg')
  })

  it('shows a stored value with more decimals at two', () => {
    expect(decimalText(61.257)).toBe('61,26')
  })

  it('writes every number as Intl does for pt-PT, rounding included', () => {
    const intlDecimal = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2, useGrouping: false })
    const intlRatio = new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false })
    const edges = [0, -0, 1.005, 2.675, 0.125, 0.995, 9.95, 9999.995, -0.001, -1.005, 0.1 + 0.2, 1e-7, 1e21, 2 ** 53 + 2, NaN, Infinity, -Infinity]
    const spread = Array.from({ length: 20000 }, (_, i) => [i / 1000, i / 3, (i * 7919) / 997, -i / 200]).flat()
    for (const n of [...edges, ...spread]) {
      expect(decimalText(n), String(n)).toBe(intlDecimal.format(n))
      expect(ratioText(n), String(n)).toBe(intlRatio.format(n))
    }
  })
})

describe('typed numbers', () => {
  it('reads a comma or a point and rounds to two decimals', () => {
    expect(parseTyped('61,25', true, 0, MAX_TYPED)).toEqual({ kind: 'value', value: 61.25 })
    expect(parseTyped('61.25', true, 0, MAX_TYPED)).toEqual({ kind: 'value', value: 61.25 })
    expect(parseTyped('61,257', true, 0, MAX_TYPED)).toEqual({ kind: 'value', value: 61.26 })
    expect(parseTyped(' 60 ', true, 0, MAX_TYPED)).toEqual({ kind: 'value', value: 60 })
    expect(parseTyped('62,', true, 0, MAX_TYPED)).toEqual({ kind: 'value', value: 62 })
    expect(parseTyped(',5', true, 0, MAX_TYPED)).toEqual({ kind: 'value', value: 0.5 })
    expect(parseTyped('9999', true, 0, MAX_TYPED)).toEqual({ kind: 'value', value: 9999 })
  })

  it('reads an empty box as empty, not as invalid', () => {
    expect(parseTyped('', true, 0, MAX_TYPED)).toEqual({ kind: 'empty' })
    expect(parseTyped('  ', false, 0, MAX_TYPED)).toEqual({ kind: 'empty' })
  })

  it.each(['abc', '-5', '10000', '1,2,3', '1e3', '0x10', 'Infinity', ','])('refuses %s', (raw) => {
    expect(parseTyped(raw, true, 0, MAX_TYPED)).toEqual({ kind: 'invalid' })
  })

  it('keeps whole-number fields whole', () => {
    expect(parseTyped('8', false, 0, MAX_TYPED)).toEqual({ kind: 'value', value: 8 })
    expect(parseTyped('8,5', false, 0, MAX_TYPED)).toEqual({ kind: 'invalid' })
    expect(parseTyped('8.0', false, 0, MAX_TYPED)).toEqual({ kind: 'invalid' })
  })

  it('ignores a typed number under the minimum, such as 0 sets', () => {
    expect(parseTyped('0', false, 1, MAX_TYPED)).toEqual({ kind: 'invalid' })
    expect(parseTyped('1', false, 1, MAX_TYPED)).toEqual({ kind: 'value', value: 1 })
    expect(parseTyped('0', false, 0, MAX_TYPED)).toEqual({ kind: 'value', value: 0 })
    expect(parseTyped('', false, 1, MAX_TYPED)).toEqual({ kind: 'empty' })
  })

  it('ignores a typed number over the maximum, such as 53 weeks', () => {
    expect(parseTyped('53', false, 1, 52)).toEqual({ kind: 'invalid' })
    expect(parseTyped('52', false, 1, 52)).toEqual({ kind: 'value', value: 52 })
  })
})

describe('ranges and ratios', () => {
  it('writes a range, or one number when it is a single target', () => {
    expect(rangeText({ min: 8, max: 12 })).toBe('8–12')
    expect(rangeText({ min: 2, max: 2 })).toBe('2')
  })

  it('writes a ratio with one decimal', () => {
    expect(ratioText(2)).toBe('2,0')
    expect(ratioText(1.46)).toBe('1,5')
  })
})
