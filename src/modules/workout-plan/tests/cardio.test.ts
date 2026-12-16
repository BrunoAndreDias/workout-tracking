import { describe, expect, it } from 'vitest'
import { cardioRows } from '../../../domain/cardioRows.ts'
import type { PlanChange } from '../planChange.ts'
import { B, P, TODAY, ids, readValue } from '../../../domain/workoutFixtures.ts'
import { UPPER, created, day } from './planFixtures.ts'
import { plansAfter } from '../plansAfter.ts'
import { changePlans } from '../planChange.ts'
import { parseWorkoutPlans, plansToDoc, WORKOUT_PLANS_SCHEMA_VERSION } from '../plansDocument.ts'

const target = { planId: P, blockId: B, dayId: UPPER.id }
const addCardio: PlanChange = { type: 'addPlannedCardio', ...target }
const setMinutes = (minutes: number): PlanChange => ({ type: 'setPlannedCardio', ...target, minutes })
const addExercise = (name: string, id: string): PlanChange => ({ type: 'addPlannedExercise', ...target, name, newExerciseId: ids.exercise(id), today: TODAY })
const kinds = (s: typeof created) => cardioRows(day(s).exercises, day(s).cardio).map((r) => (r.kind === 'cardio' ? 'cardio' : r.exercise.exerciseId))

describe('a planned Cardio', () => {
  it('a new plan’s days start with none', () => {
    for (const d of created.plans[0].blocks[0].days) expect(d).not.toHaveProperty('cardio')
  })

  it('adds one Cardio of 30 minutes after the rows already there, and a second add does nothing', () => {
    const once = plansAfter([addCardio], created)
    expect(day(once).cardio).toEqual({ minutes: 30, at: UPPER.exercises.length })
    expect(plansAfter([setMinutes(45), addCardio], once).plans[0].blocks[0].days[0].cardio).toEqual({ minutes: 45, at: UPPER.exercises.length })
    expect(day(once, 1)).not.toHaveProperty('cardio')
  })

  it('keeps its place: an Exercise added later goes after it', () => {
    const s = plansAfter([addCardio, addExercise('Supino', 'e1')], created)
    expect(kinds(s)).toEqual([...UPPER.exercises.map((p) => p.exerciseId), 'cardio', 'e1'])
  })

  it('moves up when a row before it is removed, and stays when one after it is', () => {
    const placed = plansAfter([{ type: 'removePlannedExercise', ...target, exerciseId: UPPER.exercises[1].exerciseId }], plansAfter([addCardio, addExercise('Remo', 'e2')], created))
    expect(kinds(placed)).toEqual([UPPER.exercises[0].exerciseId, ...UPPER.exercises.slice(2).map((p) => p.exerciseId), 'cardio', 'e2'])
    expect(kinds(plansAfter([{ type: 'removePlannedExercise', ...target, exerciseId: ids.exercise('e2') }], placed)).at(-1)).toBe('cardio')
  })

  it('a swap keeps it in place', () => {
    const s = plansAfter([addExercise('Supino', 'e1'), addCardio, { type: 'swapPlannedExercise', ...target, exerciseId: UPPER.exercises[0].exerciseId, name: 'Remo', newExerciseId: ids.exercise('e2'), today: TODAY }], created)
    expect(kinds(s).at(-1)).toBe('cardio')
    expect(kinds(s)[0]).toBe('e2')
  })

  it('takes any whole number of minutes from 1, and refuses 0 or a fraction', () => {
    const s = plansAfter([addCardio, setMinutes(1)], created)
    expect(day(s).cardio?.minutes).toBe(1)
    expect(day(plansAfter([setMinutes(600)], s)).cardio?.minutes).toBe(600)
    for (const minutes of [0, -5, 2.5]) expect(changePlans(s, setMinutes(minutes)).kind).toBe('refused')
  })

  it('setting minutes on a day with no Cardio adds none', () => {
    expect(day(plansAfter([setMinutes(20)], created))).not.toHaveProperty('cardio')
  })

  it('removes it, and the day reads as before', () => {
    const s = plansAfter([addCardio, { type: 'removePlannedCardio', ...target }], created)
    expect(day(s)).toEqual(UPPER)
    expect(day(s)).not.toHaveProperty('cardio')
  })

  it('a copied block carries each day’s Cardio', () => {
    const s = plansAfter([addCardio, setMinutes(15), { type: 'addBlock', planId: P, blockId: ids.block('b2'), copyOf: B }], created)
    const [a, copy] = s.plans[0].blocks
    expect(copy.days.map((d) => d.cardio)).toEqual(a.days.map((d) => d.cardio))
    expect(copy.days[0].cardio).toEqual({ minutes: 15, at: UPPER.exercises.length })
  })
})

const CARDIO_SINCE = 6

describe('a Workout Day’s planned Cardio in the plans document', () => {
  const withCardio = plansAfter([addCardio, setMinutes(20)], created)
  const stored = (version: number) => JSON.parse(JSON.stringify({ version, ...plansToDoc(withCardio) }))
  const dayWith = (cardio: unknown) => {
    const doc = stored(WORKOUT_PLANS_SCHEMA_VERSION)
    doc.plans[0].blocks[0].days[0].cardio = cardio
    return doc
  }

  it('is written at the current version, which carries Cardio, and reads back', () => {
    expect(WORKOUT_PLANS_SCHEMA_VERSION).toBeGreaterThanOrEqual(CARDIO_SINCE)
    expect(parseWorkoutPlans(stored(WORKOUT_PLANS_SCHEMA_VERSION))).toEqual({ kind: 'read', value: { plans: withCardio.plans, activePlanId: P } })
  })

  it('a version 5 plan loads unchanged, with no Cardio, ignoring a cardio key', () => {
    const v5 = stored(5)
    v5.plans[0].split = 'ppf'
    v5.plans[0].blocks = v5.plans[0].blocks.map(({ lightEvery: _v8, ...b }: { lightEvery: unknown }) => ({ ...b, light: false }))
    const read = readValue(parseWorkoutPlans(v5))
    expect(read).toEqual({ plans: created.plans.map((p) => ({ ...p, blocks: p.blocks.map((b) => ({ ...b, lightEvery: null })) })), activePlanId: P })
    expect(read?.plans[0].blocks[0].days[0]).not.toHaveProperty('cardio')
  })

  it.each([
    ['0 minutes', { minutes: 0, at: 0 }],
    ['a fraction of a minute', { minutes: 2.5, at: 0 }],
    ['text minutes', { minutes: '20', at: 0 }],
    ['a place past the last row', { minutes: 20, at: UPPER.exercises.length + 1 }],
    ['a negative place', { minutes: 20, at: -1 }],
    ['no place', { minutes: 20 }],
    ['null', null],
  ])('refuses the document for a Cardio with %s', (_, cardio) => {
    expect(parseWorkoutPlans(dayWith(cardio))).toMatchObject({ kind: 'refused', rule: expect.any(String) })
  })
})
