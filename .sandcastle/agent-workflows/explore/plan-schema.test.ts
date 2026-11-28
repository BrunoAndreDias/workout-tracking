import { describe, expect, it } from 'vitest'
import { explorePlanSchema } from './plan-schema.ts'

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
