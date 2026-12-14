import { describe, expect, it } from 'vitest'
import { mapSame } from './mapSame.ts'

describe('mapSame', () => {
  const items = [{ n: 1 }, { n: 2 }]

  it('returns the same array when the callback returns every item as it came', () => {
    expect(mapSame(items, (item) => item)).toBe(items)
  })

  it('returns a new array that keeps the untouched items as the same objects', () => {
    const mapped = mapSame(items, (item) => (item.n === 2 ? { n: 3 } : item))
    expect(mapped).not.toBe(items)
    expect(mapped[0]).toBe(items[0])
    expect(mapped[1]).toEqual({ n: 3 })
  })
})
