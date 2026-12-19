import { describe, expect, it } from 'vitest'
import { DEFAULT_PROGRESSION } from '../../../domain/progression.ts'
import { block, cycle, HISTORY, ids, PEITO } from '../../../domain/workoutFixtures.ts'
import { activePlanLoads, changeSettings, freshSettings, loadExamples, parseSettings, PROGRESSION_SINCE, SETTINGS_SCHEMA_VERSION, isRestChanged, isSectionChanged, offersResetAll, SETTINGS_SECTIONS } from '../settings.ts'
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
    expect(reset).toEqual({ kind: 'accepted', settings: { rest: { main: 180, secondary: 120, isolation: 90, abs: 60 }, sound: true, automaticRest: true, progression: DEFAULT_PROGRESSION } })
  })

  it('counts a length set back to its default as unchanged', () => {
    const back = settingsAfter({ type: 'setRestLength', role: 'main', seconds: 195 }, { type: 'setRestLength', role: 'main', seconds: 180 })
    expect(isRestChanged(back, 'main')).toBe(false)
  })
})

describe('switching the beep', () => {
  it('turns Som off and on again, leaving the lengths alone', () => {
    const off = settingsAfter({ type: 'setRestLength', role: 'main', seconds: 240 }, { type: 'setSound', sound: false })
    expect(off).toEqual({ rest: { main: 240, secondary: 120, isolation: 90, abs: 60 }, sound: false, automaticRest: true, progression: DEFAULT_PROGRESSION })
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

  it('is not shown when only one of the two sections differs', () => {
    expect(offersResetAll(settingsAfter({ type: 'setAutomaticRest', on: false }), SETTINGS_SECTIONS)).toBe(false)
  })

  it('puts every setting back to its default', () => {
    const changed = settingsAfter({ type: 'setRestLength', role: 'main', seconds: 240 }, { type: 'setAutomaticRest', on: false })
    expect(changeSettings(changed, { type: 'resetAll' })).toEqual({ kind: 'accepted', settings: freshSettings() })
    expect(changeSettings(freshSettings(), { type: 'resetAll' })).toEqual({ kind: 'unchanged' })
  })
})

describe('changing the load bands', () => {
  const bands = [{ from: 0, step: 1 }, { from: 25, step: 2.5 }, { from: 100, step: 5 }]

  it('takes a table that starts at 0 kg and rises', () => {
    expect(settingsAfter({ type: 'setLoadBands', bands }).progression.bands).toEqual(bands)
    expect(changeSettings(freshSettings(), { type: 'setLoadBands', bands: DEFAULT_PROGRESSION.bands })).toEqual({ kind: 'unchanged' })
  })

  it.each([
    ['an empty table', []],
    ['a first band that does not start at 0 kg', [{ from: 5, step: 1 }]],
    ['starts that do not ascend', [{ from: 0, step: 1 }, { from: 25, step: 2.5 }, { from: 25, step: 5 }]],
    ['starts in descending order', [{ from: 0, step: 1 }, { from: 50, step: 2.5 }, { from: 25, step: 5 }]],
    ['more than 6 bands', [0, 10, 20, 30, 40, 50, 60].map((from) => ({ from, step: 1 }))],
    ['a step under 0,25 kg', [{ from: 0, step: 0.2 }]],
    ['a step over 20 kg', [{ from: 0, step: 20.5 }]],
    ['a step with 3 decimals', [{ from: 0, step: 1.125 }]],
  ])('refuses %s, naming the rule', (_label, refused) => {
    expect(changeSettings(freshSettings(), { type: 'setLoadBands', bands: refused })).toMatchObject({ kind: 'refused', reason: { change: 'setLoadBands' } })
  })

  it('takes 6 bands and the steps 0,25 and 20 kg', () => {
    const six = [0, 10, 20, 30, 40, 50].map((from, i) => ({ from, step: i === 0 ? 0.25 : 20 }))
    expect(settingsAfter({ type: 'setLoadBands', bands: six }).progression.bands).toEqual(six)
  })
})

describe('the Nível and the RIR Targets', () => {
  it('sets the numbers of a Nível, and Intermédio is the default', () => {
    const advanced = settingsAfter({ type: 'setNivel', nivel: 'advanced' })
    expect(advanced.progression.rir.main).toEqual({ min: 1, max: 2 })
    expect(changeSettings(advanced, { type: 'setNivel', nivel: 'intermediate' })).toEqual({ kind: 'accepted', settings: freshSettings() })
  })

  it('takes a custom range of 0 to 3 for a Role', () => {
    expect(settingsAfter({ type: 'setRirTarget', role: 'abs', min: 0, max: 3 }).progression.rir.abs).toEqual({ min: 0, max: 3 })
  })

  it.each([
    ['a max of 4', 0, 4],
    ['a min above the max', 3, 2],
    ['a negative min', -1, 2],
    ['a fraction', 1, 1.5],
  ])('refuses %s', (_label, min, max) => {
    expect(changeSettings(freshSettings(), { type: 'setRirTarget', role: 'main', min, max })).toMatchObject({ kind: 'refused', reason: { change: 'setRirTarget' } })
  })
})

describe('resetting the progression section', () => {
  it('puts the bands and the Nível back, and shows Repor tudo only with both sections changed', () => {
    const changed = settingsAfter({ type: 'setLoadBands', bands: [{ from: 0, step: 2 }] }, { type: 'setNivel', nivel: 'beginner' })
    expect(isSectionChanged(changed, 'progression')).toBe(true)
    expect(isSectionChanged(changed, 'rest')).toBe(false)
    expect(offersResetAll(changed, SETTINGS_SECTIONS)).toBe(false)
    const both = settingsAfter({ type: 'setLoadBands', bands: [{ from: 0, step: 2 }] }, { type: 'setSound', sound: false })
    expect(offersResetAll(both, SETTINGS_SECTIONS)).toBe(true)
    expect(changeSettings(changed, { type: 'resetSection', section: 'progression' })).toEqual({ kind: 'accepted', settings: freshSettings() })
    expect(changeSettings(both, { type: 'resetAll' })).toEqual({ kind: 'accepted', settings: freshSettings() })
  })
})

describe('reading the Settings document', () => {
  const doc = (version: number, extra: object) => ({ version, rest: { main: 180, secondary: 120, isolation: 90, abs: 60 }, sound: true, automaticRest: true, ...extra })
  const read = (raw: unknown) => parseSettings(raw)

  it('reads version 2 as the default progression plus its own rest values', () => {
    const v2 = 2
    expect(read(doc(v2, { rest: { main: 240, secondary: 120, isolation: 90, abs: 60 } }))).toEqual({ kind: 'read', value: { ...freshSettings(), rest: { main: 240, secondary: 120, isolation: 90, abs: 60 } } })
  })

  it('reads a version 3 document with its own progression', () => {
    const progression = { bands: [{ from: 0, step: 2 }], rir: { ...DEFAULT_PROGRESSION.rir, main: { min: 1, max: 3 } } }
    expect(read(doc(SETTINGS_SCHEMA_VERSION, { progression }))).toMatchObject({ kind: 'read', value: { progression } })
  })

  it('reads progression from the version that added it onward, not only at that version', () => {
    const progression = { bands: [{ from: 0, step: 2 }], rir: DEFAULT_PROGRESSION.rir }
    expect(SETTINGS_SCHEMA_VERSION).toBeGreaterThanOrEqual(PROGRESSION_SINCE)
    expect(read(doc(PROGRESSION_SINCE, { progression }))).toMatchObject({ kind: 'read', value: { progression } })
    expect(read(doc(PROGRESSION_SINCE - 1, { progression }))).toMatchObject({ kind: 'read', value: { progression: DEFAULT_PROGRESSION } })
  })

  it.each([
    ['no progression', undefined],
    ['an empty table', { bands: [], rir: DEFAULT_PROGRESSION.rir }],
    ['a table that does not start at 0 kg', { bands: [{ from: 1, step: 1 }], rir: DEFAULT_PROGRESSION.rir }],
    ['too many bands', { bands: [0, 1, 2, 3, 4, 5, 6].map((from) => ({ from, step: 1 })), rir: DEFAULT_PROGRESSION.rir }],
    ['a step of 21 kg', { bands: [{ from: 0, step: 21 }], rir: DEFAULT_PROGRESSION.rir }],
    ['a RIR max of 4', { bands: DEFAULT_PROGRESSION.bands, rir: { ...DEFAULT_PROGRESSION.rir, main: { min: 2, max: 4 } } }],
    ['a RIR min above the max', { bands: DEFAULT_PROGRESSION.bands, rir: { ...DEFAULT_PROGRESSION.rir, abs: { min: 3, max: 1 } } }],
    ['a missing Role', { bands: DEFAULT_PROGRESSION.bands, rir: { main: { min: 2, max: 2 } } }],
  ])('refuses the whole document with %s', (_label, progression) => {
    expect(read(doc(SETTINGS_SCHEMA_VERSION, { progression })).kind).toBe('refused')
  })
})

describe('the live examples', () => {
  it('uses 10, 25, 60, 100 and 150 kg with no history', () => {
    expect(loadExamples([], DEFAULT_PROGRESSION.bands).map((e) => e.load)).toEqual([10, 25, 60, 100, 150])
  })

  it('shows the lightest, a middle and the heaviest load, with the next load, the percent and the load after 3 raises', () => {
    const rows = loadExamples([60, 10, 150, 40, 100], DEFAULT_PROGRESSION.bands)
    expect(rows.map((e) => e.load)).toEqual([10, 60, 150])
    expect(rows[0]).toMatchObject({ next: 11, afterThree: 13, outsideRange: false })
    expect(rows[0]?.percent).toBeCloseTo(10)
    expect(rows[2]).toMatchObject({ next: 152.5, afterThree: 157.5, outsideRange: true })
    expect(rows[2]?.percent).toBeCloseTo(1.667, 2)
  })

  it('warns when a step falls outside 2 to 10%, and the next load follows the edited bands', () => {
    const rows = loadExamples([10, 150], [{ from: 0, step: 2 }, { from: 100, step: 5 }])
    expect(rows.map((e) => [e.next, e.outsideRange])).toEqual([[12, true], [155, false]])
  })

  it('takes the last done load of each Exercise of the active plan, and none without a plan or a load', () => {
    const plan = cycle(null, [block('b', 8, [PEITO, { id: ids.day('d2'), name: 'Dia 2', exercises: [] }, { id: ids.day('d3'), name: 'Dia 3', exercises: [] }])], 'b')
    expect(activePlanLoads(plan, HISTORY)).toEqual([70])
    expect(activePlanLoads(plan, [])).toEqual([])
    expect(activePlanLoads(undefined, HISTORY)).toEqual([])
  })
})
