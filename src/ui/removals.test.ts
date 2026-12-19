import { describe, expect, it } from 'vitest'
import type { RunState } from '../modules/block-state/index.ts'
import { done, ids, note, PEITO, pending, SUPINO } from '../domain/workoutFixtures.ts'
import { removeBlockQuestion, removeCardioQuestion, removeExerciseQuestion, removeGymQuestion, removeOwnEquipmentQuestion, removePlannedQuestion, removePlanQuestion, removeSessionQuestion, removeSetQuestion } from './removals.ts'

const run = (doneWeeks: number, dayIds = [PEITO.id]): RunState => ({ exerciseId: SUPINO, dayIds, weeks: 6, done: doneWeeks, week: doneWeeks + 1, keptWeek: null, principal: false, status: 'running' })

describe('which removals ask first', () => {
  it('removes an Exercise with nothing logged on one tap', () => {
    expect(removeExerciseQuestion('Supino', { sets: [pending(null, null), pending(null, null)], note: undefined, pain: null, afterEffects: 0 })).toBeNull()
  })

  it('asks before removing an Exercise and names the sets logged for it', () => {
    expect(removeExerciseQuestion('Supino', { sets: [done(8, 60), done(7, 60), pending(null, null)], note: undefined, pain: null, afterEffects: 0 })).toBe('Remover “Supino”? Perdes 2 séries registadas.')
    expect(removeExerciseQuestion('Supino', { sets: [done(8, 60)], note: undefined, pain: null, afterEffects: 0 })).toBe('Remover “Supino”? Perdes 1 série registada.')
  })

  it('counts only done sets, not pending sets holding a Suggested Target or a typed value', () => {
    expect(removeExerciseQuestion('Supino', { sets: [done(8, 60), pending(8, 60), pending(8, 60, 2)], note: undefined, pain: null, afterEffects: 0 })).toBe('Remover “Supino”? Perdes 1 série registada.')
    expect(removeExerciseQuestion('Supino', { sets: [pending(8, 60), pending(8, 60)], note: undefined, pain: null, afterEffects: 0 })).toBeNull()
  })

  it('counts the Exercise Note and its After-effects as logged too', () => {
    expect(removeExerciseQuestion('Supino', { sets: [pending(null, null)], note: note('Ombro'), pain: null, afterEffects: 2 })).toBe('Remover “Supino”? Perdes a nota e 2 notas de depois do treino.')
    expect(removeExerciseQuestion('Supino', { sets: [done(8, 60)], note: note('Ombro'), pain: null, afterEffects: 1 })).toBe('Remover “Supino”? Perdes 1 série registada, a nota e 1 nota de depois do treino.')
  })

  it('counts a pain score as logged, 0 included', () => {
    expect(removeExerciseQuestion('Supino', { sets: [pending(null, null)], note: undefined, pain: 0, afterEffects: 0 })).toBe('Remover “Supino”? Perdes a dor registada (0).')
    expect(removeExerciseQuestion('Supino', { sets: [done(8, 60)], note: note('Ombro'), pain: 7, afterEffects: 0 })).toBe('Remover “Supino”? Perdes 1 série registada, a nota e a dor registada (7).')
  })

  it('removes an empty set on one tap', () => {
    expect(removeSetQuestion('Supino', 2, pending(null, null))).toBeNull()
  })

  it('asks before removing a set that is done or holds a value, and says what it holds', () => {
    expect(removeSetQuestion('Supino', 0, done(8, 61.25, 2))).toBe('Remover a série 1 de “Supino” (61,25 kg × 8, RIR 2, feita)?')
    expect(removeSetQuestion('Supino', 1, pending(7, null))).toBe('Remover a série 2 de “Supino” (7 reps)?')
    expect(removeSetQuestion('Supino', 2, pending(null, 60))).toBe('Remover a série 3 de “Supino” (60 kg)?')
    expect(removeSetQuestion('Supino', 0, pending(null, null, 1))).toBe('Remover a série 1 de “Supino” (RIR 1)?')
    expect(removeSetQuestion('Supino', 0, pending(0, 0))).toBe('Remover a série 1 de “Supino” (0 kg × 0)?')
  })

  it('removes cardio with no minutes on one tap, and asks when minutes were logged', () => {
    expect(removeCardioQuestion(null)).toBeNull()
    expect(removeCardioQuestion(20)).toBe('Remover o cardio e os 20 min registados?')
    expect(removeCardioQuestion(0)).toBe('Remover o cardio e os 0 min registados?')
  })

  it('removes a planned Exercise on one tap while its weeks-to-swap count is empty', () => {
    expect(removePlannedQuestion('Supino', PEITO, undefined)).toBeNull()
    expect(removePlannedQuestion('Supino', PEITO, run(0))).toBeNull()
  })

  it('asks before removing a planned Exercise whose weeks done would be lost', () => {
    expect(removePlannedQuestion('Supino', PEITO, run(3))).toBe('Remover “Supino” de Peito? Perdes a contagem de 3 semanas feitas.')
  })

  it('removes a planned Exercise on one tap while another day keeps its count', () => {
    expect(removePlannedQuestion('Supino', PEITO, run(3, [PEITO.id, ids.day('d-costas')]))).toBeNull()
  })

  it('always asks before removing a session, a plan or a block, and says logged sessions stay', () => {
    expect(removeSessionQuestion('Peito')).toBe('Eliminar o treino “Peito”?')
    expect(removePlanQuestion('Força')).toBe('Eliminar o plano de treino “Força”? Os treinos registados ficam.')
    expect(removeBlockQuestion('Bloco B')).toBe('Remover o “Bloco B” e os seus dias? Os treinos registados ficam.')
  })

  it('asks before removing a Local or own Material', () => {
    expect(removeGymQuestion('Casa')).toBe('Remover o local “Casa”?')
    expect(removeOwnEquipmentQuestion('Elásticos')).toBe('Remover “Elásticos”? Sai dos locais e dos exercícios que o pedem.')
  })
})
