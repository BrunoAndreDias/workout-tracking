import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const failing = [
  ['optional', 'export function f(a?: number) { return a }'],
  ['default', 'export function f(a = 1) { return a }'],
  ['arrow-default', 'export const f = (a: number[] = []) => a'],
  ['destructured-default', 'export function f({ a = 1 }: { a: number }) { return a }'],
  ['options-default', 'export function f({ a }: { a: number } = { a: 1 }) { return a }'],
  ['inline-option', 'export function f({ a }: { a?: number }) { return a }'],
  ['local-props', 'interface Props { a?: number }\nexport function F({ a }: Props) { return a }'],
  ['local-intersection', 'type Props = { a: number } & { b?: string }\nexport function F(props: Props) { return props }'],
  ['declared', 'export declare function f(a?: number): number'],
]
const passing = [
  ['required', 'export function f(a: number | null) { return a }'],
  ['rest', 'export function f(...a: number[]) { return a }'],
  ['exported-shape', 'export interface Doc { a?: number }\nexport function f(doc: Doc) { return doc }'],
  ['unused-local-shape', 'interface Doc { a?: number }\nexport const d: Doc = {}'],
  ['body-default', 'export function f(a: number | null) { const b = a ?? 1; return b }'],
]

const flagged = new Set<string>()
const dir = mkdtempSync(join(tmpdir(), 'params-lint-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))
beforeAll(() => {
  const files = [...failing, ...passing].map(([name, source]) => {
    const file = join(dir, `${name}.ts`)
    writeFileSync(file, `${source}\n`)
    return file
  })
  const run = spawnSync(resolve('node_modules/.bin/oxlint'), ['-c', '.oxlintrc.json', '-f', 'unix', ...files], { encoding: 'utf8' })
  for (const line of run.stdout.split('\n')) {
    if (line.includes('treino(required-params)')) flagged.add(basename(line.slice(0, line.indexOf(':')), '.ts'))
  }
})

describe('treino/required-params', () => {
  it.each(failing)('fails an %s parameter', (name) => {
    expect(flagged.has(name)).toBe(true)
  })

  it.each(passing)('passes a %s parameter', (name) => {
    expect(flagged.has(name)).toBe(false)
  })
})
