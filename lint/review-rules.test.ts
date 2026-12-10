import { describe, expect, it } from 'vitest'
import { lintSources } from './lintSources.ts'

const header = "import { expect } from 'vitest'\ndeclare const x: object\n"

describe('treino-review/fetch-through-request-json', () => {
  const failing = [
    ['bare', "export const v = fetch('/api/stores')"],
    ['global', "export const v = globalThis.fetch('/api/stores')"],
    ['window', "export const v = window.fetch('/api/stores')"],
  ]
  const passing = [
    ['passed-on', 'export const v = [globalThis.fetch]'],
    ['injected', "export const v = (request: typeof fetch) => request('/api/stores')"],
  ]
  const flagged = lintSources('treino-review(fetch-through-request-json)', header, [...failing, ...passing])
  it.each(failing)('flags %s', (name) => expect(flagged.has(name)).toBe(true))
  it.each(passing)('allows %s', (name) => expect(flagged.has(name)).toBe(false))
})

describe('treino-review/no-undefined-in-to-match-object', () => {
  const failing = [
    ['top', 'expect(x).toMatchObject({ k: undefined })'],
    ['nested', 'expect(x).toMatchObject({ a: { k: undefined } })'],
  ]
  const passing = [
    ['value', 'expect(x).toMatchObject({ k: 1 })'],
    ['to-equal', 'expect(x).toEqual({ k: undefined })'],
    ['absent', "expect(x).not.toHaveProperty('k')"],
  ]
  const flagged = lintSources('treino-review(no-undefined-in-to-match-object)', header, [...failing, ...passing])
  it.each(failing)('flags %s', (name) => expect(flagged.has(name)).toBe(true))
  it.each(passing)('allows %s', (name) => expect(flagged.has(name)).toBe(false))
})

describe('built-in rules that replace prose', () => {
  const sources = [
    ['any', 'export const f = (v: any) => v'],
    ['thrown-string', "export const g = () => { throw 'no' }"],
    ['thrown-error', "export const h = () => { throw new Error('no') }"],
  ]
  it('refuses an any', () => expect(lintSources('no-explicit-any', header, sources)).toEqual(new Set(['any'])))
  it('refuses a thrown value that is not an Error', () => expect(lintSources('no-throw-literal', header, sources)).toEqual(new Set(['thrown-string'])))
})
