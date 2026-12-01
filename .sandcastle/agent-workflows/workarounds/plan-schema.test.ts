import { describe, expect, it } from 'vitest'
import { checkPlan, workaroundsPlanSchema } from './plan-schema.ts'

const issue = { title: 'Resolve the revision conflict in the store', body: 'Three callers retry it instead.', humanOnly: false }
const plan = (issues: unknown[]) => ({ report: '| Rank | Pattern |', issues })

describe('workaroundsPlanSchema', () => {
  it('takes ten issues', () => {
    const ten = plan(Array.from({ length: 10 }, () => issue))

    expect(workaroundsPlanSchema.parse(ten)).toEqual(ten)
  })

  it('takes a report with no new issues', () => {
    expect(workaroundsPlanSchema.safeParse(plan([])).success).toBe(true)
  })

  it('refuses eleven issues', () => {
    expect(workaroundsPlanSchema.safeParse(plan(Array.from({ length: 11 }, () => issue))).success).toBe(false)
  })

  it('refuses a title over 80 characters and takes one of exactly 80', () => {
    expect(workaroundsPlanSchema.safeParse(plan([{ ...issue, title: 'x'.repeat(81) }])).success).toBe(false)
    expect(workaroundsPlanSchema.safeParse(plan([{ ...issue, title: 'x'.repeat(80) }])).success).toBe(true)
  })

  it('refuses an empty report, title or body', () => {
    expect(workaroundsPlanSchema.safeParse({ ...plan([issue]), report: ' ' }).success).toBe(false)
    expect(workaroundsPlanSchema.safeParse(plan([{ ...issue, title: '' }])).success).toBe(false)
    expect(workaroundsPlanSchema.safeParse(plan([{ ...issue, body: '\n' }])).success).toBe(false)
  })

  it('refuses an issue that does not say whether only a human can fix it', () => {
    const { humanOnly: _, ...unmarked } = issue
    expect(workaroundsPlanSchema.safeParse(plan([unmarked])).success).toBe(false)
  })

  it('refuses fields it does not know, so a plan cannot smuggle in a label', () => {
    expect(workaroundsPlanSchema.safeParse(plan([{ ...issue, labels: ['agent:implement'] }])).success).toBe(false)
    expect(workaroundsPlanSchema.safeParse({ ...plan([issue]), close: [12] }).success).toBe(false)
  })
})

describe('checkPlan', () => {
  it('hands back the parsed plan', () => {
    expect(checkPlan(JSON.stringify(plan([issue])))).toEqual({ ok: true, plan: plan([issue]) })
  })

  it('names where an invalid plan fails', () => {
    const check = checkPlan(JSON.stringify(plan([{ ...issue, title: 'x'.repeat(81) }])))

    expect(check.ok).toBe(false)
    expect(!check.ok && check.problems[0]).toMatch(/^issues\.0\.title: /)
  })

  it('refuses text that is not JSON', () => {
    expect(checkPlan('<plan>')).toMatchObject({ ok: false, problems: [expect.stringMatching(/^The plan is not JSON/)] })
  })
})
