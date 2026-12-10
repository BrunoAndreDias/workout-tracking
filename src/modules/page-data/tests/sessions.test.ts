import { describe, expect, it } from 'vitest'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { B, date, ids, pending } from '../../../domain/workoutFixtures.ts'
import type { PageData } from '../pageData.ts'
import { BENCH, EARLIER, LATER, openPage, P1, PUSH, serverWithSessions, SESSIONS_DOC } from './fakeBrowser.ts'

const NEW = ids.session('s-new')
const REASON = 'Última: 60 kg × 7 · RIR 2, alvo 2. Faz 8 com 60 kg.'
const sessionsOf = (page: PageData) => page.current().workouts.sessions
const sessionOf = (page: PageData, id: typeof NEW) => sessionsOf(page).find((s) => s.id === id)

async function startedPage() {
  const storage = memoryStorage({})
  const page = await openPage(storage, serverWithSessions())
  page.changeWorkouts({ type: 'startSession', sessionId: NEW, date: date('2026-10-06'), dayId: PUSH.id })
  return { page, storage }
}

describe('the sessions on a page', () => {
  it('starting from a day adds a session filled at each Suggested Target, and saves it', async () => {
    const { page, storage } = await startedPage()
    expect(sessionsOf(page).map((s) => s.id)).toEqual([EARLIER, LATER, NEW])
    expect(sessionOf(page, NEW)?.exercises[0]).toEqual({ exerciseId: BENCH, sets: Array(PUSH.exercises[0].sets).fill(pending(8, 60)), target: { kg: 60, reps: 8, rir: 2 }, reason: REASON })
    expect(sessionOf(page, NEW)?.exercises).toHaveLength(PUSH.exercises.length)
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions]).sessions).toHaveLength(3)
  })

  it('starting without a day, or from one no plan has, gives a blank session, and a taken id adds nothing', async () => {
    const { page } = await startedPage()
    const before = page.current()
    page.changeWorkouts({ type: 'startSession', sessionId: NEW, date: date('2026-10-07'), dayId: null })
    expect(page.current()).toBe(before)
    page.changeWorkouts({ type: 'startSession', sessionId: ids.session('s-livre'), date: date('2026-10-07'), dayId: null })
    page.changeWorkouts({ type: 'startSession', sessionId: ids.session('s-gone'), date: date('2026-10-07'), dayId: ids.day('gone') })
    expect(sessionOf(page, ids.session('s-livre'))).toEqual({ id: 's-livre', date: '2026-10-07', workoutDayId: null, exercises: [] })
    expect(sessionOf(page, ids.session('s-gone'))?.workoutDayId).toBeNull()
  })

  it('a session change reaches only its own session, and saves it', async () => {
    const { page, storage } = await startedPage()
    const [earlier, later] = sessionsOf(page)
    page.changeWorkouts({ type: 'setSetKg', sessionId: LATER, exerciseId: BENCH, index: 0, kg: 65 })
    page.changeWorkouts({ type: 'setSetReps', sessionId: LATER, exerciseId: BENCH, index: 0, reps: 6 })
    page.changeWorkouts({ type: 'setSetDone', sessionId: LATER, exerciseId: BENCH, index: 0, done: true })
    const [nowEarlier, nowLater, started] = sessionsOf(page)
    expect(nowLater.exercises[0].sets).toEqual([{ done: true, kg: 65, reps: 6, rir: null }])
    expect(nowLater).not.toBe(later)
    expect(nowEarlier).toBe(earlier)
    expect(started.exercises[0].reason).toBe(REASON)
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions]).sessions[1].exercises[0].sets[0]).toMatchObject({ kg: 65, reps: 6, done: true })
  })

  it('a change to a session or a set no one has changes nothing', async () => {
    const { page } = await startedPage()
    const before = page.current()
    page.changeWorkouts({ type: 'setSessionFeel', sessionId: ids.session('gone'), feel: 3 })
    page.changeWorkouts({ type: 'setSetKg', sessionId: LATER, exerciseId: BENCH, index: 5, kg: 60 })
    page.changeWorkouts({ type: 'removeSet', sessionId: LATER, exerciseId: BENCH, index: 5 })
    expect(page.current()).toBe(before)
  })

  it('deleting a session removes it and saves the rest', async () => {
    const { page, storage } = await startedPage()
    page.changeWorkouts({ type: 'deleteSession', sessionId: EARLIER })
    expect(sessionsOf(page).map((s) => s.id)).toEqual([LATER, NEW])
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions]).sessions.map((s: { id: string }) => s.id)).toEqual([LATER, NEW])
  })

  it('the saved targets, reasons and logged Cardio stay put when an earlier session or the plan changes, or the plan is deleted', async () => {
    const { page } = await startedPage()
    const day = { planId: P1, blockId: B, dayId: PUSH.id }
    page.changeWorkouts({ type: 'addSessionCardio', sessionId: NEW })
    page.changeWorkouts({ type: 'setSessionCardio', sessionId: NEW, minutes: 40 })
    const logged = sessionOf(page, NEW)
    page.changeWorkouts({ type: 'setSetKg', sessionId: EARLIER, exerciseId: BENCH, index: 0, kg: 100 })
    page.changeWorkouts({ type: 'tapSetRir', sessionId: EARLIER, exerciseId: BENCH, index: 0, rir: 4 })
    page.changeWorkouts({ type: 'setPlannedExercise', ...day, planned: { ...PUSH.exercises[0], reps: { min: 3, max: 5 } } })
    page.changeWorkouts({ type: 'addPlannedCardio', ...day })
    page.changeWorkouts({ type: 'setPlannedCardio', ...day, minutes: 50 })
    page.changeWorkouts({ type: 'deletePlan', planId: P1 })
    expect(sessionOf(page, NEW)).toBe(logged)
    expect(logged?.exercises[0]).toMatchObject({ target: { kg: 60, reps: 8, rir: 2 }, reason: REASON })
    expect(logged?.cardio?.minutes).toBe(40)
  })
})

describe('the sessions on a read-only page', () => {
  it('refuse every session change and save nothing', async () => {
    const server = serverWithSessions()
    const page = await openPage(null, server)
    const before = page.current()
    page.changeWorkouts({ type: 'startSession', sessionId: NEW, date: date('2026-10-06'), dayId: PUSH.id })
    page.changeWorkouts({ type: 'setSetDone', sessionId: LATER, exerciseId: BENCH, index: 0, done: true })
    page.changeWorkouts({ type: 'addSessionCardio', sessionId: LATER })
    page.changeWorkouts({ type: 'deleteSession', sessionId: EARLIER })
    expect(page.current()).toBe(before)
    expect(server.saves).toEqual([])
    expect(page.exportable?.getItem(STORE_ADDRESS.workoutSessions)).toBe(SESSIONS_DOC)
  })
})
