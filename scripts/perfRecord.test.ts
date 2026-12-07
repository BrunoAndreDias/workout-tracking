import { describe, expect, it } from 'vitest'
import { perfRecord, type PerfRun } from './perfRecord.ts'

const recorded: PerfRun = { comparing: false, failed: false, weeks: 52, recordedWeeks: 52, noWrite: false }

describe('perfRecord', () => {
  it('writes a clean run on the recorded weeks', () => {
    expect(perfRecord(recorded)).toEqual({ write: true })
  })

  it('writes nothing for a run with page errors, and says why', () => {
    expect(perfRecord({ ...recorded, failed: true })).toEqual({ write: false, reason: 'the run had page errors' })
  })

  it('names the page errors first when the weeks are also off', () => {
    expect(perfRecord({ ...recorded, failed: true, weeks: 2 })).toEqual({ write: false, reason: 'the run had page errors' })
  })

  it('writes nothing for a run on other weeks', () => {
    expect(perfRecord({ ...recorded, weeks: 2 })).toEqual({ write: false, reason: '--weeks 2 is not the recorded 52' })
  })

  it('writes nothing when asked not to, or when comparing against another tree', () => {
    expect(perfRecord({ ...recorded, noWrite: true })).toEqual({ write: false })
    expect(perfRecord({ ...recorded, comparing: true, failed: true })).toEqual({ write: false })
  })
})
