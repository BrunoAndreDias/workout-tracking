import { describe, expect, it } from 'vitest'
import { noteOf, quoted, setCount, swapOf, weeksDone } from './texts.ts'

describe('shared texts', () => {
  it('puts a name between curly quotes', () => {
    expect(quoted('Casa')).toBe('“Casa”')
  })

  it('counts sets, singular only for one', () => {
    expect(setCount(0)).toBe('0 séries')
    expect(setCount(1)).toBe('1 série')
    expect(setCount(2)).toBe('2 séries')
  })

  it('counts weeks done, singular only for one', () => {
    expect(weeksDone(0)).toBe('0 semanas feitas')
    expect(weeksDone(1)).toBe('1 semana feita')
    expect(weeksDone(3)).toBe('3 semanas feitas')
  })

  it('names the note and swap controls after the Exercise', () => {
    expect(noteOf('Supino plano')).toBe('Nota de Supino plano')
    expect(swapOf('Supino plano')).toBe('Trocar Supino plano')
  })
})
