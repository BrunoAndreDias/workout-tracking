import { describe, expect, it } from 'vitest'
import { checkExplorePlan, explorePlanSchema } from './plan-schema.ts'

const entry = { number: 12, tag: 'easy-call', comment: 'Easy call: the RIR target is read but never shown.' }

describe('explorePlanSchema', () => {
  it('takes one entry per issue with a known tag and a comment', () => {
    const plan = { issues: [entry, { number: 14, tag: 'easy-call', duplicate_of: 12, comment: 'Same missing RIR target as #12.' }] }

    expect(explorePlanSchema.parse(plan)).toEqual(plan)
  })

  it.each(['needs-a-human', 'blocked'])('takes the stopping tag %s', (tag) => {
    expect(explorePlanSchema.safeParse({ issues: [{ ...entry, tag }] }).success).toBe(true)
  })

  it('refuses a tag the apply job does not branch on', () => {
    expect(explorePlanSchema.safeParse({ issues: [{ ...entry, tag: 'maybe' }] }).success).toBe(false)
  })

  it('refuses an empty or blank comment', () => {
    expect(explorePlanSchema.safeParse({ issues: [{ ...entry, comment: '' }] }).success).toBe(false)
    expect(explorePlanSchema.safeParse({ issues: [{ ...entry, comment: '  \n' }] }).success).toBe(false)
  })

  it('refuses fields it does not know, so a plan cannot smuggle in an action', () => {
    expect(explorePlanSchema.safeParse({ issues: [{ ...entry, labels: ['agent:implement'] }] }).success).toBe(false)
    expect(explorePlanSchema.safeParse({ issues: [entry], close: [12] }).success).toBe(false)
  })

  it('refuses an issue number that is not a positive integer', () => {
    expect(explorePlanSchema.safeParse({ issues: [{ ...entry, number: 1.5 }] }).success).toBe(false)
    expect(explorePlanSchema.safeParse({ issues: [{ ...entry, duplicate_of: 0 }] }).success).toBe(false)
  })
})

describe('checkExplorePlan', () => {
  const plan = (issues: object[]) => JSON.stringify({ issues })
  const duplicate = { number: 14, tag: 'easy-call', duplicate_of: 12, comment: 'Same as #12.' }

  it('passes a plan with one entry per issue in the batch and duplicates of surviving issues', () => {
    expect(checkExplorePlan(plan([entry, duplicate]), [14, 12]).ok).toBe(true)
  })

  it('refuses a plan that is not JSON or breaks the schema', () => {
    expect(checkExplorePlan('{', [12])).toMatchObject({ ok: false, problems: [expect.stringContaining('The plan is not JSON')] })
    expect(checkExplorePlan(plan([{ ...entry, tag: 'maybe' }]), [12]).ok).toBe(false)
  })

  it('refuses a plan that misses or adds an issue', () => {
    expect(checkExplorePlan(plan([entry]), [12, 14])).toEqual({ ok: false, problems: ['The plan needs exactly one entry for each of [12,14].'] })
    expect(checkExplorePlan(plan([entry, entry]), [12])).toEqual({ ok: false, problems: ['The plan needs exactly one entry for each of [12].'] })
  })

  it('refuses a duplicate of an issue that does not survive', () => {
    expect(checkExplorePlan(plan([entry, { ...duplicate, duplicate_of: 13 }]), [12, 14])).toEqual({ ok: false, problems: ['#14 is a duplicate of #13, which is not a surviving issue in this batch.'] })
    expect(checkExplorePlan(plan([{ ...entry, duplicate_of: 14 }, duplicate]), [12, 14]).ok).toBe(false)
  })
})
