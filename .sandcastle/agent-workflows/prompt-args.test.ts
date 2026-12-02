import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { HUNTERS, huntPromptFiles } from './hunt/hunters.ts'
import { actionsImplementArgs, IMPLEMENT_PROMPT, localImplementArgs } from './implement/prompt-args.ts'
import { IMPLEMENT_PR_PROMPT, implementPrArgs } from './implement-pr/paths.ts'
import { MERGE_PROMPT, mergeArgs } from './merge/paths.ts'
import { SPEC_PROMPT, specImplementArgs, specPrompt } from './implement-spec/prompt-args.ts'
import { actionsReviewArgs, localReviewArgs, REVIEW_PROMPT } from './review/prompt-args.ts'
import { NO_SCREENSHOTS } from './shared/screenshots.ts'

const placeholders = (file: string) => [...new Set([...readFileSync(file, 'utf8').matchAll(/\{\{\s*([A-Za-z_]\w*)\s*\}\}/g)].map((m) => m[1]))].sort()
const keys = (args: object) => Object.keys(args).sort()
const issue = { number: 7, title: 'Mostrar o alvo de RIR', branch: 'sandcastle/issue-7-rir' }

describe('one prompt for local and Actions runs', () => {
  it('gives the implement prompt exactly its placeholders, both ways', () => {
    expect(keys(actionsImplementArgs('agent/issue-7-1'))).toEqual(placeholders(IMPLEMENT_PROMPT))
    expect(keys(localImplementArgs(issue))).toEqual(placeholders(IMPLEMENT_PROMPT))
  })

  it('gives the review prompt exactly its placeholders, both ways', () => {
    expect(keys(actionsReviewArgs({ prNumber: '9', branch: 'agent/issue-7-1', baseRef: 'main' }))).toEqual(placeholders(REVIEW_PROMPT))
    expect(keys(localReviewArgs(issue, 'sandcastle/run-1'))).toEqual(placeholders(REVIEW_PROMPT))
  })

  it('reviews against the base the branch started from', () => {
    expect(actionsReviewArgs({ prNumber: '9', branch: 'b', baseRef: 'main' }).FIXED_POINT).toBe('origin/main')
    expect(localReviewArgs(issue, 'sandcastle/run-1').FIXED_POINT).toBe('sandcastle/run-1')
  })

  it('tells the reviewer to look for the warning the implement script writes', () => {
    const warning = '⚠️ No screenshots'
    expect(NO_SCREENSHOTS).toContain(warning)
    expect(actionsReviewArgs({ prNumber: '9', branch: 'b', baseRef: 'main' }).MISSING_SHOTS).toContain(warning)
  })

  it('gives the explore prompt nothing to fill: the batch is a file', () => {
    expect(placeholders(fileURLToPath(new URL('./explore/prompt.md', import.meta.url)))).toEqual([])
  })

  it('gives each hunter prompt nothing to fill: the open issues are a file', () => {
    for (const hunter of HUNTERS) for (const file of huntPromptFiles(hunter)) expect(placeholders(file)).toEqual([])
  })

  it('gives the Implement PR prompt exactly its placeholders', () => {
    expect(keys(implementPrArgs({ prNumber: '9', branch: 'agent/issue-7-1' }))).toEqual(placeholders(IMPLEMENT_PR_PROMPT))
  })

  it('gives the merge prompt exactly its placeholders', () => {
    expect(keys(mergeArgs({ prNumber: '9', branch: 'agent/issue-7-1', conflicts: ['src/a.ts'] }))).toEqual(placeholders(MERGE_PROMPT))
  })

  it('gives the spec run the implement prompt and its own section, with exactly their placeholders', () => {
    const prompt = specPrompt()
    expect(prompt.startsWith(readFileSync(IMPLEMENT_PROMPT, 'utf8').trimEnd())).toBe(true)
    expect(prompt.endsWith(readFileSync(SPEC_PROMPT, 'utf8'))).toBe(true)
    const inPrompt = [...new Set([...prompt.matchAll(/\{\{\s*([A-Za-z_]\w*)\s*\}\}/g)].map((m) => m[1]))].sort()
    expect(keys(specImplementArgs({ specNumber: '3', subIssueNumber: '5', branch: 'spec/3-rir', base: 'abc123' }))).toEqual(inPrompt)
  })
})
