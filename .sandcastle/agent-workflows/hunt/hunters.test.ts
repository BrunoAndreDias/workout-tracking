import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HUNTERS, huntPrompt, huntPromptFiles, isHunter } from './hunters.ts'

describe('huntPrompt', () => {
  it('gives each hunter its own definitions, then the shared steps', () => {
    for (const hunter of HUNTERS) {
      const [definitions, steps] = huntPromptFiles(hunter).map((file) => readFileSync(file, 'utf8').trimEnd())
      expect(huntPrompt(hunter)).toBe(`${definitions}\n\n${steps}`)
    }
  })
})

describe('isHunter', () => {
  it('takes the two hunters and refuses anything else', () => {
    expect(isHunter('workarounds')).toBe(true)
    expect(isHunter('patterns')).toBe(true)
    expect(isHunter('../implement/prompt')).toBe(false)
  })
})
