import { describe, expect, it } from 'vitest'
import { answerList, currentReply, decidePut, formatHave, parseFeedbackEnabled, parseFeedbackReply, parseHave, parsePut, parsePutReply, parseStoreList } from './storeProtocol.ts'
import { DEVICE_ADDRESS, STORE_ADDRESS } from '../modules/storage/addresses.ts'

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

describe('parsePutReply', () => {
  it('reads a positive integer rev', () => {
    expect(parsePutReply({ rev: 1 })).toEqual({ rev: 1 })
    expect(parsePutReply({ rev: 7 })).toEqual({ rev: 7 })
  })

  it('refuses anything else', () => {
    for (const body of [null, 7, [], {}, { rev: 0 }, { rev: -1 }, { rev: 1.5 }, { rev: '2' }]) expect(parsePutReply(body)).toBeNull()
  })
})

describe('parseStoreList', () => {
  const none = () => null

  it('keeps known stores with a doc and an integer rev', () => {
    expect(parseStoreList({ [PLANS]: { doc: '{}', rev: 2 }, [DEVICE_ADDRESS.theme]: { doc: 'dark', rev: 1 } }, none)).toEqual({ [PLANS]: { doc: '{}', rev: 2 } })
  })

  it('fills a store sent without its doc from the unchanged copy, and drops it when there is none', () => {
    const unchanged = (key: string, rev: number) => (key === PLANS && rev === 4 ? '{"held":true}' : null)
    expect(parseStoreList({ [PLANS]: { rev: 4 }, [EXERCISES]: { rev: 2 } }, unchanged)).toEqual({ [PLANS]: { doc: '{"held":true}', rev: 4 } })
  })

  it('skips entries without an integer rev or with a non-string doc', () => {
    expect(parseStoreList({ [PLANS]: { doc: '{}', rev: 1.5 }, [EXERCISES]: { doc: null, rev: 1 } }, none)).toEqual({})
  })

  it('skips entries with a rev below 1', () => {
    expect(parseStoreList({ [PLANS]: { doc: '{}', rev: 0 }, [EXERCISES]: { doc: '{}', rev: -2 } }, none)).toEqual({})
  })

  it('refuses a body that is not an object', () => {
    for (const raw of [null, 'x', 3]) expect(parseStoreList(raw, none)).toBeNull()
  })
})

describe('formatHave and parseHave', () => {
  it('round-trips the revs of the stores a client holds', () => {
    const revs = { [PLANS]: 4, [EXERCISES]: 12 }
    expect(formatHave(revs)).toBe(`${PLANS}:4,${EXERCISES}:12`)
    expect(parseHave(formatHave(revs))).toEqual(revs)
    expect(parseHave(formatHave({}))).toEqual({})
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
    expect(answerList(stored, `${PLANS}:2,${EXERCISES}:4`)).toEqual({ [PLANS]: { rev: 2 }, [EXERCISES]: { doc: '{"e":1}', rev: 5 } })
  })

  it('sends every store whole without have, and ignores what have says about unknown keys', () => {
    expect(answerList(stored, null)).toEqual(stored)
    expect(answerList(stored, `${DEVICE_ADDRESS.theme}:2`)).toEqual(stored)
    expect(answerList({}, `${PLANS}:2`)).toEqual({})
  })
})

describe('parseFeedbackReply', () => {
  it('reads an issue URL, an error, or both', () => {
    expect(parseFeedbackReply({ issueUrl: 'https://example.test/issues/1' })).toEqual({ issueUrl: 'https://example.test/issues/1', error: null })
    expect(parseFeedbackReply({ error: 'Diz o que aconteceu.' })).toEqual({ issueUrl: null, error: 'Diz o que aconteceu.' })
    expect(parseFeedbackReply({ issueUrl: 'https://example.test/issues/1', error: 'X' })).toEqual({ issueUrl: 'https://example.test/issues/1', error: 'X' })
  })

  it('refuses anything else, an empty issue URL included', () => {
    for (const body of [null, 'x', 3, [], {}, { issueUrl: 1 }, { issueUrl: '' }, { error: null }, { enabled: true }]) expect(parseFeedbackReply(body)).toBeNull()
  })
})

describe('parseFeedbackEnabled', () => {
  it('reads whether the server files feedback', () => {
    expect(parseFeedbackEnabled({ enabled: true })).toBe(true)
    expect(parseFeedbackEnabled({ enabled: false })).toBe(false)
  })

  it('refuses a reply without a true or false enabled', () => {
    for (const body of [null, true, [], {}, { enabled: 'true' }, { enabled: 1 }, { issueUrl: 'https://example.test/issues/1' }]) expect(parseFeedbackEnabled(body)).toBeNull()
  })
})
