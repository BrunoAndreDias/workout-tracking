import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { actionsImplementArgs, IMPLEMENT_PROMPT, localImplementArgs } from './implement/prompt-args.ts'
import { actionsReviewArgs, localReviewArgs, REVIEW_PROMPT } from './review/prompt-args.ts'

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
})
