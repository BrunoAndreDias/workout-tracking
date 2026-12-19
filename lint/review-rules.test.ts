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

describe('treino-review/lazy-use-state', () => {
  const hooks = "declare function useState<T>(v: T | (() => T)): T\n"
  const failing = [
    ['set', 'export const v = useState(new Set<string>())'],
    ['map', 'export const v = useState(new Map())'],
  ]
  const passing = [
    ['lazy', 'export const v = useState(() => new Set<string>())'],
    ['plain', 'export const v = useState(0)'],
  ]
  const flagged = lintSources('treino-review(lazy-use-state)', hooks, [...failing, ...passing])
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

describe('type-aware rules that replace prose', () => {
  const kind = "type Kind = 'a' | 'b'\ndeclare const k: Kind\n"
  const switches = [
    ['default-absorbs', `${kind}export function f() { switch (k) { case 'a': return 1; default: return 2 } }`],
    ['missing-case', `${kind}export function f() { switch (k) { case 'a': console.log(k) } }`],
    ['every-case', `${kind}export function f() { switch (k) { case 'a': case 'b': return 1 } }`],
  ]
  it('refuses a switch over a union that does not name every member', () =>
    expect(lintSources('switch-exhaustiveness-check', header, switches)).toEqual(new Set(['default-absorbs', 'missing-case'])))

  const save = 'async function save(): Promise<void> {}\n'
  const promises = [
    ['dropped', `${save}export function f() { save() }`],
    ['async-callback', `${save}export function f() { [1].forEach(async () => { await save() }) }`],
    ['awaited', `${save}export async function f() { await save() }`],
    ['caught', `${save}export function f() { save().catch(console.error) }`],
    ['marked-void', `${save}export function f() { void save() }`],
  ]
  it('refuses a promise nobody awaits, catches or marks void', () => expect(lintSources('no-floating-promises', header, promises)).toEqual(new Set(['dropped'])))
  it('refuses an async function where a void callback is expected', () => expect(lintSources('no-misused-promises', header, promises)).toEqual(new Set(['async-callback'])))
})
