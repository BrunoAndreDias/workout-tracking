import { describe, expect, it } from 'vitest'
import { isHunter } from './hunters.ts'

describe('isHunter', () => {
  it('takes the two hunters and refuses anything else', () => {
    expect(isHunter('workarounds')).toBe(true)
    expect(isHunter('patterns')).toBe(true)
    expect(isHunter('../implement/prompt')).toBe(false)
  })
})
