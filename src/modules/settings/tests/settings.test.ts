import { describe, expect, it } from 'vitest'
import { changeSettings, freshSettings, isRestChanged, isSectionChanged, offersResetAll, SETTINGS_SECTIONS } from '../settings.ts'
import type { SettingsSection, SettingsSectionId } from '../settings.ts'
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
    expect(reset).toEqual({ kind: 'accepted', settings: { rest: { main: 180, secondary: 120, isolation: 90, abs: 60 }, sound: true, automaticRest: true } })
  })

  it('counts a length set back to its default as unchanged', () => {
    const back = settingsAfter({ type: 'setRestLength', role: 'main', seconds: 195 }, { type: 'setRestLength', role: 'main', seconds: 180 })
    expect(isRestChanged(back, 'main')).toBe(false)
  })
})

describe('switching the beep', () => {
  it('turns Som off and on again, leaving the lengths alone', () => {
    const off = settingsAfter({ type: 'setRestLength', role: 'main', seconds: 240 }, { type: 'setSound', sound: false })
    expect(off).toEqual({ rest: { main: 240, secondary: 120, isolation: 90, abs: 60 }, sound: false, automaticRest: true })
    expect(changeSettings(off, { type: 'setSound', sound: true })).toEqual({ kind: 'accepted', settings: { ...off, sound: true } })
  })

  it('is no change when Som already has that value', () => {
    expect(changeSettings(freshSettings(), { type: 'setSound', sound: true })).toEqual({ kind: 'unchanged' })
  })
})

describe('switching automatic rest', () => {
  it('is on by default, turns off and on again', () => {
    expect(freshSettings().automaticRest).toBe(true)
    const off = settingsAfter({ type: 'setAutomaticRest', on: false })
    expect(off.automaticRest).toBe(false)
    expect(changeSettings(off, { type: 'setAutomaticRest', on: true })).toEqual({ kind: 'accepted', settings: freshSettings() })
  })

  it('is no change when it already has that value', () => {
    expect(changeSettings(freshSettings(), { type: 'setAutomaticRest', on: true })).toEqual({ kind: 'unchanged' })
  })

  it('keeps the lengths and Som while off, so they come back as they were', () => {
    const changed = settingsAfter({ type: 'setRestLength', role: 'main', seconds: 240 }, { type: 'setSound', sound: false })
    const off = settingsAfter({ type: 'setRestLength', role: 'main', seconds: 240 }, { type: 'setSound', sound: false }, { type: 'setAutomaticRest', on: false })
    expect(off).toMatchObject({ rest: changed.rest, sound: false })
    expect(changeSettings(off, { type: 'setAutomaticRest', on: true })).toEqual({ kind: 'accepted', settings: changed })
  })
})

describe('resetting the rest section', () => {
  it('puts the switch, the lengths and Som back, and refuses nothing', () => {
    const changed = settingsAfter({ type: 'setRestLength', role: 'main', seconds: 240 }, { type: 'setSound', sound: false }, { type: 'setAutomaticRest', on: false })
    expect(isSectionChanged(changed, 'rest')).toBe(true)
    expect(changeSettings(changed, { type: 'resetSection', section: 'rest' })).toEqual({ kind: 'accepted', settings: freshSettings() })
  })

  it('is no change when the section already holds the defaults', () => {
    expect(isSectionChanged(freshSettings(), 'rest')).toBe(false)
    expect(changeSettings(freshSettings(), { type: 'resetSection', section: 'rest' })).toEqual({ kind: 'unchanged' })
  })

  it.each([
    ['the switch off', { type: 'setAutomaticRest', on: false }],
    ['a length changed', { type: 'setRestLength', role: 'abs', seconds: 45 }],
    ['Som off', { type: 'setSound', sound: false }],
  ] as const)('counts %s as differing', (_label, change) => {
    expect(isSectionChanged(settingsAfter(change), 'rest')).toBe(true)
  })
})

describe('Repor tudo', () => {
  const section = (id: SettingsSectionId, differing: boolean): SettingsSection => ({ id, differs: () => differing })
  const sections = (differing: readonly boolean[]) => differing.map((d) => section('rest', d))

  it.each([
    [0, [false, false], false],
    [1, [true, false], false],
    [2, [true, true], true],
    [3, [true, true, true], true],
  ])('with %i changed sections is shown: %s', (_n, differing, shown) => {
    expect(offersResetAll(freshSettings(), sections(differing))).toBe(shown)
  })

  it('is never shown with the one section of today', () => {
    expect(offersResetAll(settingsAfter({ type: 'setAutomaticRest', on: false }), SETTINGS_SECTIONS)).toBe(false)
  })

  it('puts every setting back to its default', () => {
    const changed = settingsAfter({ type: 'setRestLength', role: 'main', seconds: 240 }, { type: 'setAutomaticRest', on: false })
    expect(changeSettings(changed, { type: 'resetAll' })).toEqual({ kind: 'accepted', settings: freshSettings() })
    expect(changeSettings(freshSettings(), { type: 'resetAll' })).toEqual({ kind: 'unchanged' })
  })
})
