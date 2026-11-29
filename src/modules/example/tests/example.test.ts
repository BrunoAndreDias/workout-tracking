import { describe, expect, it } from 'vitest'
import { toSlug } from '../index.ts'

describe('toSlug', () => {
  it('lowercases a title and joins its words with hyphens', () => {
    expect(toSlug('  Treino de Pernas! ')).toBe('treino-de-pernas')
  })
})
