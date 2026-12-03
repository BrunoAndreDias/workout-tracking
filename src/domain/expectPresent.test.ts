import { describe, expect, it } from 'vitest'
import { expectPresent } from './expectPresent.ts'

describe('expectPresent', () => {
  it('hands back a present value, falsy ones included', () => {
    expect(expectPresent(0)).toBe(0)
    expect(expectPresent('')).toBe('')
  })

  it('fails with a message that names the missing value', () => {
    expect(() => expectPresent(null)).toThrow('Expected a value, got null')
    expect(() => expectPresent(undefined)).toThrow('Expected a value, got undefined')
  })
})
