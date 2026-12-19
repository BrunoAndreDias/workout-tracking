import { describe, expect, it } from 'vitest'
import { parseWorkoutPlans, plansToDoc, WORKOUT_PLANS_SCHEMA_VERSION } from '../plansDocument.ts'
import { storedPlans } from './planFixtures.ts'
import { newerVersion, readValue } from '../../../domain/workoutFixtures.ts'

const V7_PLANS = 7
const V8_PLANS = 8
const V9_PLANS = 9
const ROW = { exerciseId: 'e1', role: 'main', sets: 4, reps: { min: 6, max: 6 } }
const RUN = { exerciseId: 'e1', weeks: 10, since: '2026-09-28' }
const day = (id: string, exercises: object[] = []) => ({ id, name: id, exercises })
const DAYS = [day('d1', [ROW]), day('d2'), day('d3')]
const BLOCK = { id: 'b1', name: 'Bloco A', weeks: 2, lightEvery: 6, days: DAYS, runs: [RUN] }
const PLAN = { id: 'p1', name: 'Força', split: 'ulf', blocks: [BLOCK], start: { blockId: 'b1', since: '2026-10-05' } }
const plans = (...list: unknown[]) => storedPlans(list, 'p1')
const withBlock = (block: object) => plans({ ...PLAN, blocks: [{ ...BLOCK, ...block }] })
const withStart = (start: unknown) => storedPlans([start === undefined ? { ...PLAN, start: undefined } : { ...PLAN, start }], 'p1')
const readStart = (raw: unknown) => readValue(parseWorkoutPlans(raw)).plans[0].start
const inB2 = (days: readonly { id: string }[]) => days.map((d) => ({ ...d, id: `b2-${d.id}` }))

describe('the plans document', () => {
  it('reads a block’s one Exercise Run per Exercise, an Exercise on two days included, and a run with no limit', () => {
    const second = { ...ROW, exerciseId: 'e2' }
    const block = { ...BLOCK, days: [day('d1', [ROW, second]), day('d2', [ROW]), day('d3')], runs: [RUN, { exerciseId: 'e2', weeks: null, since: '2026-10-05' }] }
    expect(readValue(parseWorkoutPlans(plans({ ...PLAN, blocks: [block] }))).plans[0].blocks[0].runs).toEqual(block.runs)
  })

  it('reads plan, block and day names trimmed, and a blank one as its default name', () => {
    const blank = { ...PLAN, name: '  ', blocks: [{ ...BLOCK, name: '', days: [{ ...DAYS[0], name: ' ' }, DAYS[1], { ...DAYS[2], name: ' Pernas ' }] }] }
    const read = readValue(parseWorkoutPlans(plans({ ...PLAN, name: ' Força ' }, { ...blank, id: 'p2', blocks: [{ ...blank.blocks[0], id: 'b2', days: inB2(blank.blocks[0].days) }], start: null })))
    expect(read?.plans.map((p) => [p.name, p.blocks.map((b) => [b.name, b.days.map((d) => d.name)])])).toEqual([
      ['Força', [['Bloco A', ['d1', 'd2', 'd3']]]],
      ['Plano de treino 2', [['Bloco A', ['Dia 1', 'd2', 'Pernas']]]],
    ])
  })

  it('gives a blank name a default no other plan, block or day in its list has', () => {
    const days = [{ ...DAYS[0], name: '' }, { ...DAYS[1], name: 'Dia 1' }, DAYS[2]]
    const read = readValue(parseWorkoutPlans(plans({ ...PLAN, name: 'Plano de treino 1' }, { ...PLAN, id: 'p2', name: '', blocks: [{ ...BLOCK, id: 'b2', name: '', days: inB2(days) }, { ...BLOCK, id: 'b3', name: 'Bloco A', days: [day('x1'), day('x2'), day('x3')], runs: [] }], start: null })))
    expect(read?.plans[1].name).toBe('Plano de treino 2')
    expect(read?.plans[1].blocks.map((b) => b.name)).toEqual(['Bloco B', 'Bloco A'])
    expect(read?.plans[1].blocks[0].days.map((d) => d.name)).toEqual(['Dia 2', 'Dia 1', 'd3'])
  })

  it.each([
    ['a rep range upside down', withBlock({ days: [day('d1', [{ ...ROW, reps: { min: 12, max: 8 } }]), DAYS[1], DAYS[2]] })],
    ['zero sets', withBlock({ days: [day('d1', [{ ...ROW, sets: 0 }]), DAYS[1], DAYS[2]] })],
    ['no role', withBlock({ days: [day('d1', [{ ...ROW, role: undefined }]), DAYS[1], DAYS[2]] })],
    ['an unknown role', withBlock({ days: [day('d1', [{ ...ROW, role: 'warmup' }]), DAYS[1], DAYS[2]] })],
    ['an exercise run of 0 weeks', withBlock({ runs: [{ ...RUN, weeks: 0 }] })],
    ['an exercise run of 53 weeks', withBlock({ runs: [{ ...RUN, weeks: 53 }] })],
    ['an exercise run of 2.5 weeks', withBlock({ runs: [{ ...RUN, weeks: 2.5 }] })],
    ['an exercise run with no weeks key', withBlock({ runs: [{ exerciseId: 'e1', since: '2026-09-28' }] })],
    ['an exercise run since a bad date', withBlock({ runs: [{ ...RUN, since: '2026-02-30' }] })],
    ['an exercise run since a number', withBlock({ runs: [{ ...RUN, since: 20261005 }] })],
    ['an exercise run with no start', withBlock({ runs: [{ ...RUN, since: null }] })],
    ['an exercise run kept on a bad date', withBlock({ runs: [{ ...RUN, kept: '2026-02-30' }] })],
    ['an exercise run kept on null', withBlock({ runs: [{ ...RUN, kept: null }] })],
    ['an exercise run kept on a number', withBlock({ runs: [{ ...RUN, kept: 20261005 }] })],
    ['a block with no runs key', plans({ ...PLAN, blocks: [{ id: 'b1', name: 'Bloco A', weeks: 2, lightEvery: 6, days: DAYS }] })],
    ['no run for a planned Exercise', withBlock({ runs: [] })],
    ['a run for an Exercise no day plans', withBlock({ runs: [RUN, { ...RUN, exerciseId: 'e2' }] })],
    ['two runs for one Exercise', withBlock({ runs: [RUN, { ...RUN, weeks: 4 }] })],
    ['a version 4 document', { ...plans(PLAN), version: 4 }],
    ['an unknown split', plans({ ...PLAN, split: 'ppl' })],
    ['four days in a 3-day split', withBlock({ days: [...DAYS, day('d4')] })],
    ['two days in a 3-day split', withBlock({ days: DAYS.slice(0, 2) })],
    ['three days in a 4-day split', plans({ ...PLAN, split: 'ul' })],
    ['a second block of four days in a 3-day split', plans({ ...PLAN, blocks: [BLOCK, { ...BLOCK, id: 'b2', days: [day('x1'), day('x2'), day('x3'), day('x4')], runs: [] }] })],
    ['no active plan while there are plans', { ...plans(PLAN), activePlanId: null }],
    ['an active plan while there are none', plans()],
    ['no blocks', plans({ ...PLAN, blocks: [], start: null })],
    ['two blocks with one id', plans({ ...PLAN, blocks: [BLOCK, { ...BLOCK, days: [day('x1'), day('x2'), day('x3')], runs: [] }] })],
    ['one day id in two blocks', plans({ ...PLAN, blocks: [BLOCK, { ...BLOCK, id: 'b2' }] })],
    ['one day id in two plans', plans(PLAN, { ...PLAN, id: 'p2', blocks: [{ ...BLOCK, id: 'b2' }], start: null })],
    ['0 weeks', withBlock({ weeks: 0 })],
    ['53 weeks', withBlock({ weeks: 53 })],
    ['a block with no lightEvery key', plans({ ...PLAN, blocks: [{ id: 'b1', name: 'Bloco A', weeks: 2, days: DAYS, runs: [RUN] }] })],
    ['a block with the old light key in place of lightEvery', plans({ ...PLAN, blocks: [{ id: 'b1', name: 'Bloco A', weeks: 2, light: true, days: DAYS, runs: [RUN] }] })],
    ['light weeks every 0 weeks', withBlock({ lightEvery: 0 })],
    ['light weeks every 53 weeks', withBlock({ lightEvery: 53 })],
    ['light weeks every 2.5 weeks', withBlock({ lightEvery: 2.5 })],
    ['light weeks every "6" weeks', withBlock({ lightEvery: '6' })],
    ['a version 7 block with no light key', { ...plans({ ...PLAN, blocks: [{ id: 'b1', name: 'Bloco A', weeks: 2, days: DAYS, runs: [RUN] }] }), version: V7_PLANS }],
    ['a version 7 light that is not true or false', { ...plans({ ...PLAN, blocks: [{ ...BLOCK, lightEvery: undefined, light: 'sim' }] }), version: V7_PLANS }],
    ['a start on a block not in the plan', plans({ ...PLAN, start: { blockId: 'b9', since: '2026-10-05' } })],
    ['a start on a bad date', plans({ ...PLAN, start: { blockId: 'b1', since: '2026-02-30' } })],
    ['no start key', plans({ id: 'p1', name: 'Força', split: 'ulf', blocks: [BLOCK] })],
    ['an early light week on a Tuesday', plans({ ...PLAN, earlyLight: [{ from: '2026-10-06', exerciseIds: null }] })],
    ['two early light weeks from one Monday', plans({ ...PLAN, earlyLight: [{ from: '2026-10-05', exerciseIds: null }, { from: '2026-10-05', exerciseIds: ['e1'] }] })],
    ['an early light week naming no Exercise', plans({ ...PLAN, earlyLight: [{ from: '2026-10-05', exerciseIds: [] }] })],
    ['an early light week naming an Exercise twice', plans({ ...PLAN, earlyLight: [{ from: '2026-10-05', exerciseIds: ['e1', 'e1'] }] })],
    ['an early light week with no exerciseIds key', plans({ ...PLAN, earlyLight: [{ from: '2026-10-05' }] })],
    ['an early light week from a bad date', plans({ ...PLAN, earlyLight: [{ from: '2026-02-30', exerciseIds: null }] })],
    ['early light weeks that are not a list', plans({ ...PLAN, earlyLight: 'sim' })],
    ['a version 1 plan in a version 5 document', plans({ id: 'p1', name: 'Força', days: DAYS })],
  ])('rejects plans with %s', (_, raw) => {
    expect(parseWorkoutPlans(raw)).toMatchObject({ kind: 'refused', rule: expect.any(String) })
  })

});

describe('a block’s light weeks', () => {
  it('reads off, every X weeks and every week', () => {
    const read = (lightEvery: number | null) => readValue(parseWorkoutPlans(withBlock({ lightEvery }))).plans[0].blocks[0].lightEvery
    expect([null, 1, 6, 52].map(read)).toEqual([null, 1, 6, 52])
  })

  it('reads a version 7 block saved light as light every week, and any other as off', () => {
    const v7 = (light: boolean) => {
      const { lightEvery: _dropped, ...block } = BLOCK
      return { ...plans({ ...PLAN, blocks: [{ ...block, light }] }), version: V7_PLANS }
    }
    expect(readValue(parseWorkoutPlans(v7(true))).plans[0].blocks[0].lightEvery).toBe(1)
    expect(readValue(parseWorkoutPlans(v7(false))).plans[0].blocks[0].lightEvery).toBe(null)
  })
})

describe('an Exercise Run’s length and kept day', () => {
  const runs = (raw: unknown) => readValue(parseWorkoutPlans(raw)).plans[0].blocks[0].runs
  const withRuns = (weeks: readonly (number | null)[]) => {
    const exercises = weeks.map((_, i) => ({ ...ROW, exerciseId: `e${i + 1}` }))
    return withBlock({ days: [day('d1', exercises), DAYS[1], DAYS[2]], runs: weeks.map((w, i) => ({ ...RUN, exerciseId: `e${i + 1}`, weeks: w })) })
  }

  it('reads the day “Manter” was tapped, and a run without one has no kept key', () => {
    expect(runs(withBlock({ runs: [{ ...RUN, kept: '2026-12-07' }] }))).toEqual([{ ...RUN, kept: '2026-12-07' }])
    expect('kept' in runs(withBlock({ runs: [RUN] }))[0]).toBe(false)
  })

  it('reads a version 8 run of exactly 8 weeks as 12, and keeps every other length and no limit', () => {
    expect(runs({ ...withRuns([8, 5, null, 12, 9]), version: V8_PLANS }).map((r) => r.weeks)).toEqual([12, 5, null, 12, 9])
  })

  it('keeps a run of 8 weeks saved at the current version, since the user chose it', () => {
    expect(runs(withRuns([8])).map((r) => r.weeks)).toEqual([8])
  })
})

describe('a plan’s stored start', () => {
  it('reads a start on one of its blocks', () => {
    expect(readStart(withStart({ blockId: 'b1', since: '2026-10-05' }))).toEqual({ blockId: 'b1', since: '2026-10-05' })
  })

  it('drops keys a start does not have', () => {
    expect(readStart(withStart({ blockId: 'b1', since: '2026-10-05', week: 2 }))).toEqual({ blockId: 'b1', since: '2026-10-05' })
  })

  it('reads null as not started', () => {
    expect(readStart(withStart(null))).toBe(null)
  })

  it.each([
    ['no start key', undefined],
    ['a block not in the plan', { blockId: 'b9', since: '2026-10-05' }],
    ['no blockId', { since: '2026-10-05' }],
    ['no since', { blockId: 'b1' }],
    ['a null since', { blockId: 'b1', since: null }],
    ['a bad date', { blockId: 'b1', since: '2026-02-30' }],
    ['a number since', { blockId: 'b1', since: 20261005 }],
    ['a string', '2026-10-05'],
    ['a list', [{ blockId: 'b1', since: '2026-10-05' }]],
    ['false', false],
  ])('rejects the document for %s', (_, start) => {
    expect(parseWorkoutPlans(withStart(start))).toMatchObject({ kind: 'refused', rule: expect.any(String) })
  })
})


describe('a plan’s early light weeks', () => {
  const EARLY = [{ from: '2026-10-12', exerciseIds: null }, { from: '2026-10-19', exerciseIds: ['e1'] }]
  const earlyOf = (raw: unknown) => readValue(parseWorkoutPlans(raw)).plans[0].earlyLight

  it('reads a version 9 document, which has none, as a plan with an empty list', () => {
    const read = readValue(parseWorkoutPlans({ ...plans(PLAN), version: V9_PLANS }))
    expect(read.plans[0].earlyLight).toEqual([])
  })

  it('ignores the key in a version 9 document, which predates it', () => {
    expect(earlyOf({ ...plans({ ...PLAN, earlyLight: EARLY }), version: V9_PLANS })).toEqual([])
  })

  it('round-trips the version 10 weeks, each whole or naming its Exercises', () => {
    const doc = { version: WORKOUT_PLANS_SCHEMA_VERSION, ...plansToDoc(readValue(parseWorkoutPlans(plans({ ...PLAN, earlyLight: EARLY })))) }
    expect(JSON.parse(JSON.stringify(doc))).toMatchObject({ plans: [{ earlyLight: EARLY }] })
    expect(earlyOf(JSON.parse(JSON.stringify(doc)))).toEqual(EARLY)
  })

  it('leaves the key out of the stored plan when it has no early light week, and reads it back as an empty list', () => {
    const read = readValue(parseWorkoutPlans(plans({ ...PLAN, earlyLight: [] })))
    expect(read.plans[0].earlyLight).toEqual([])
    expect('earlyLight' in plansToDoc(read).plans[0]).toBe(false)
  })

  it('is refused by a build that predates the version holding them', () => {
    expect(parseWorkoutPlans({ ...plans(PLAN), version: newerVersion(WORKOUT_PLANS_SCHEMA_VERSION) })).toMatchObject({ kind: 'refused' })
  })
})
