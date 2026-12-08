import { describe, expect, it } from 'vitest'
import { answerList, currentReply, decidePut, parseHave, parsePut } from '../serverRules.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../../storage/addresses.ts'

const PLANS = STORE_ADDRESS.workoutPlans
const EXERCISES = STORE_ADDRESS.exercises

describe('parsePut', () => {
  it('reads a JSON doc with a positive integer baseRev or null', () => {
    expect(parsePut(JSON.stringify({ doc: '{"a":1}', baseRev: 3 }))).toEqual({ doc: '{"a":1}', baseRev: 3 })
    expect(parsePut(JSON.stringify({ doc: '[]', baseRev: null }))).toEqual({ doc: '[]', baseRev: null })
  })

  it('refuses anything else', () => {
    for (const text of ['nope', 'null', '[]', '"x"', JSON.stringify({ doc: 'not json', baseRev: null }), JSON.stringify({ doc: 1, baseRev: null }), JSON.stringify({ doc: '{}' }), JSON.stringify({ doc: '{}', baseRev: 0 }), JSON.stringify({ doc: '{}', baseRev: 1.5 }), JSON.stringify({ doc: '{}', baseRev: '1' })]) {
      expect(parsePut(text)).toBeNull()
    }
  })
})

describe('parseHave', () => {
  it('reads the revs of the stores a client holds', () => {
    expect(parseHave(`${PLANS}:4,${EXERCISES}:12`)).toEqual({ [PLANS]: 4, [EXERCISES]: 12 })
    expect(parseHave('')).toEqual({})
  })

  it('reads nothing from a missing query, and skips unknown keys and revs below 1', () => {
    expect(parseHave(null)).toEqual({})
    expect(parseHave(`${DEVICE_ADDRESS.theme}:2,${PLANS}:0,${EXERCISES}:x,${PLANS}`)).toEqual({})
  })
})

describe('decidePut', () => {
  it('writes the next rev when baseRev is the current rev, or null on a store never written', () => {
    expect(decidePut(null, '{"a":1}', null)).toEqual({ outcome: 'write', rev: 1 })
    expect(decidePut({ doc: '{"a":1}', rev: 2 }, '{"a":2}', 2)).toEqual({ outcome: 'write', rev: 3 })
  })

  it('answers a retry of the current doc with its rev, whatever baseRev it carries', () => {
    expect(decidePut({ doc: '{"a":1}', rev: 4 }, '{"a":1}', 2)).toEqual({ outcome: 'same-doc', rev: 4 })
    expect(decidePut({ doc: '{"a":1}', rev: 1 }, '{"a":1}', null)).toEqual({ outcome: 'same-doc', rev: 1 })
  })

  it('is a conflict when baseRev is not the current rev', () => {
    expect(decidePut({ doc: '{"a":2}', rev: 2 }, '{"a":3}', 1)).toEqual({ outcome: 'conflict' })
    expect(decidePut({ doc: '{"a":2}', rev: 2 }, '{"a":3}', null)).toEqual({ outcome: 'conflict' })
    expect(decidePut(null, '{"a":1}', 4)).toEqual({ outcome: 'conflict' })
  })
})

describe('currentReply', () => {
  it('is the stored doc and rev, or null and 0 for a store never written', () => {
    expect(currentReply({ doc: '{"a":1}', rev: 3 })).toEqual({ doc: '{"a":1}', rev: 3 })
    expect(currentReply(null)).toEqual({ doc: null, rev: 0 })
  })
})

describe('answerList', () => {
  const stored = { [PLANS]: { doc: '{"p":1}', rev: 2 }, [EXERCISES]: { doc: '{"e":1}', rev: 5 } }

  it('sends each store the client holds at its current rev as its rev alone', () => {
    expect(answerList(stored, { [PLANS]: 2, [EXERCISES]: 4 })).toEqual({ [PLANS]: { rev: 2 }, [EXERCISES]: { doc: '{"e":1}', rev: 5 } })
  })

  it('sends every store whole when the client holds none', () => {
    expect(answerList(stored, {})).toEqual(stored)
    expect(answerList({}, { [PLANS]: 2 })).toEqual({})
  })
})
