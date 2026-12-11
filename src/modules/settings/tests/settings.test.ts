import { describe, expect, it } from 'vitest'
import { changeSettings, freshSettings, isRestChanged } from '../settings.ts'
import { settingsAfter } from '../settingsAfter.ts'

describe('changing a rest length', () => {
  it.each([15, 600, 225])('takes %i s', (seconds) => {
    expect(settingsAfter({ type: 'setRestLength', role: 'secondary', seconds }).rest.secondary).toBe(seconds)
  })

  it.each([0, 615, 100, 90.5])('refuses %d s, naming the rule', (seconds) => {
    expect(changeSettings(freshSettings(), { type: 'setRestLength', role: 'main', seconds })).toEqual({
      kind: 'refused',
      reason: { change: 'setRestLength', rule: 'a rest is a multiple of 15 s from 15 s to 10 min' },
    })
  })

  it('is no change when the length is the one it has', () => {
    expect(changeSettings(freshSettings(), { type: 'setRestLength', role: 'abs', seconds: 60 })).toEqual({ kind: 'unchanged' })
  })

  it('marks only the changed Role, and Repor puts its default back', () => {
    const changed = settingsAfter({ type: 'setRestLength', role: 'isolation', seconds: 120 })
    expect([isRestChanged(changed, 'isolation'), isRestChanged(changed, 'main')]).toEqual([true, false])
    const reset = changeSettings(changed, { type: 'resetRestLength', role: 'isolation' })
    expect(reset).toEqual({ kind: 'accepted', settings: { rest: { main: 180, secondary: 120, isolation: 90, abs: 60 }, sound: true } })
  })

  it('counts a length set back to its default as unchanged', () => {
    const back = settingsAfter({ type: 'setRestLength', role: 'main', seconds: 195 }, { type: 'setRestLength', role: 'main', seconds: 180 })
    expect(isRestChanged(back, 'main')).toBe(false)
  })
})
