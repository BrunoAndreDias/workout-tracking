import { describe, expect, it, vi } from 'vitest'
import { STORE_ADDRESS } from '../../storage/addresses.ts'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { B, date, ids, pending } from '../../../domain/workoutFixtures.ts'
import type { PageData } from '../pageData.ts'
import { BENCH, EARLIER, LATER, openPage, P1, UPPER, serverWithSessions, SESSIONS_DOC } from './fakeBrowser.ts'

const NEW = ids.session('s-new')
const REASON = 'Última: 60 kg × 7 · RIR 2, alvo 2. Faz 8 com 60 kg.'
const sessionsOf = (page: PageData) => page.current().workouts.sessions
const sessionOf = (page: PageData, id: typeof NEW) => sessionsOf(page).find((s) => s.id === id)

async function startedPage() {
  const storage = memoryStorage({})
  const page = await openPage(storage, serverWithSessions())
  page.changeWorkouts({ type: 'startSession', sessionId: NEW, date: date('2026-10-06'), dayId: UPPER.id })
  return { page, storage }
}

describe('the sessions on a page', () => {
  it('starting from a day adds a session filled at each Suggested Target, and saves it', async () => {
    const { page, storage } = await startedPage()
    expect(sessionsOf(page).map((s) => s.id)).toEqual([EARLIER, LATER, NEW])
    expect(sessionOf(page, NEW)?.exercises[0]).toEqual({ exerciseId: BENCH, sets: Array(UPPER.exercises[0].sets).fill(pending(8, 60)), target: { kg: 60, reps: 8, rir: 2 }, reason: REASON, planned: { role: UPPER.exercises[0].role, sets: UPPER.exercises[0].sets, reps: UPPER.exercises[0].reps } })
    expect(sessionOf(page, NEW)?.dayName).toBe(UPPER.name)
    expect(sessionOf(page, NEW)?.exercises).toHaveLength(UPPER.exercises.length)
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions]).sessions).toHaveLength(3)
  })

  it('starting without a day gives a blank session', async () => {
    const { page } = await startedPage()
    page.changeWorkouts({ type: 'startSession', sessionId: ids.session('s-livre'), date: date('2026-10-07'), dayId: null })
    expect(sessionOf(page, ids.session('s-livre'))).toEqual({ id: 's-livre', date: '2026-10-07', workoutDayId: null, exercises: [] })
  })

  it('refuses a start for a day of another plan, of another block of the active plan, or of no plan, and logs each once', async () => {
    const { page } = await startedPage()
    page.changeWorkouts({ type: 'addBlock', planId: P1, blockId: ids.block('b3'), copyOf: B })
    const before = page.current()
    const logged: unknown[][] = []
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void logged.push(args))
    for (const dayId of [ids.day('b2-d1'), ids.day('b3-d1'), ids.day('gone')]) {
      page.changeWorkouts({ type: 'startSession', sessionId: ids.session(`s-${dayId}`), date: date('2026-10-07'), dayId })
    }
    expect(page.current()).toBe(before)
    expect(logged).toEqual(Array(3).fill(['Session change startSession refused', 'a started day is in the current block of the active plan']))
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

  it('deleting a session removes it and saves the rest', async () => {
    const { page, storage } = await startedPage()
    page.changeWorkouts({ type: 'deleteSession', sessionId: EARLIER })
    expect(sessionsOf(page).map((s) => s.id)).toEqual([LATER, NEW])
    expect(JSON.parse(storage.data[STORE_ADDRESS.workoutSessions]).sessions.map((s: { id: string }) => s.id)).toEqual([LATER, NEW])
  })

  it('the saved targets, reasons and logged Cardio stay put when an earlier session or the plan changes, or the plan is deleted', async () => {
    const { page } = await startedPage()
    const day = { planId: P1, blockId: B, dayId: UPPER.id }
    page.changeWorkouts({ type: 'addSessionCardio', sessionId: NEW })
    page.changeWorkouts({ type: 'setSessionCardio', sessionId: NEW, minutes: 40 })
    const logged = sessionOf(page, NEW)
    page.changeWorkouts({ type: 'setSetKg', sessionId: EARLIER, exerciseId: BENCH, index: 0, kg: 100 })
    page.changeWorkouts({ type: 'setSetRir', sessionId: EARLIER, exerciseId: BENCH, index: 0, rir: 4 })
    page.changeWorkouts({ type: 'setExerciseRir', sessionId: EARLIER, exerciseId: BENCH, rir: 0 })
    page.changeWorkouts({ type: 'setExercisePain', sessionId: EARLIER, exerciseId: BENCH, pain: 8 })
    page.changeWorkouts({ type: 'lowerLoadAfterPain', sessionId: EARLIER, exerciseId: BENCH })
    page.changeWorkouts({ type: 'setPlannedExercise', ...day, planned: { ...UPPER.exercises[0], reps: { min: 3, max: 5 } } })
    page.changeWorkouts({ type: 'addPlannedCardio', ...day })
    page.changeWorkouts({ type: 'setPlannedCardio', ...day, minutes: 50 })
    page.changeWorkouts({ type: 'deletePlan', planId: P1 })
    expect(sessionOf(page, NEW)).toBe(logged)
    expect(logged?.exercises[0]).toMatchObject({ target: { kg: 60, reps: 8, rir: 2 }, reason: REASON })
    expect(logged?.cardio?.minutes).toBe(40)
  })

  it('a pain score given to an earlier session changes the next session started, not one already started', async () => {
    const { page } = await startedPage()
    const started = sessionOf(page, NEW)
    page.changeWorkouts({ type: 'setExercisePain', sessionId: EARLIER, exerciseId: BENCH, pain: 7 })
    page.changeWorkouts({ type: 'lowerLoadAfterPain', sessionId: EARLIER, exerciseId: BENCH })
    page.changeWorkouts({ type: 'startSession', sessionId: ids.session('s-next'), date: date('2026-10-07'), dayId: UPPER.id })
    expect(sessionOf(page, NEW)).toBe(started)
    expect(sessionOf(page, ids.session('s-next'))?.exercises[0].target?.kg).toBe(57.5)
  })
})

describe('the sessions on a read-only page', () => {
  it('refuse every session change and save nothing', async () => {
    const server = serverWithSessions()
    const page = await openPage(null, server)
    const before = page.current()
    page.changeWorkouts({ type: 'startSession', sessionId: NEW, date: date('2026-10-06'), dayId: UPPER.id })
    page.changeWorkouts({ type: 'setSetDone', sessionId: LATER, exerciseId: BENCH, index: 0, done: true })
    page.changeWorkouts({ type: 'addSessionCardio', sessionId: LATER })
    page.changeWorkouts({ type: 'deleteSession', sessionId: EARLIER })
    expect(page.current()).toBe(before)
    expect(server.saves).toEqual([])
    expect(page.exportable?.getItem(STORE_ADDRESS.workoutSessions)).toBe(SESSIONS_DOC)
  })
})
