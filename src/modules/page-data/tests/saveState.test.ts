import { describe, expect, it } from 'vitest'
import { memoryStorage } from '../../storage/memoryStorage.ts'
import { nextSaveState, storesDue } from '../saveState.ts'
import type { SaveState } from '../saveState.ts'
import { openPage, serverWithData } from './fakeBrowser.ts'

const NONE = new Set<never>()
const viewNow = async () => (await openPage(memoryStorage({}), serverWithData())).current()

describe('the save state', () => {
  it('opens clean, failed on the Stores the opening could not save, or read only', () => {
    const clean: SaveState = { kind: 'clean' }
    expect(nextSaveState(clean, { kind: 'opened', mayChange: true, unsaved: NONE })).toEqual({ kind: 'clean' })
    expect(nextSaveState(clean, { kind: 'opened', mayChange: true, unsaved: new Set(['exercises']) })).toEqual({ kind: 'failed', stores: new Set(['exercises']) })
    expect(nextSaveState(clean, { kind: 'opened', mayChange: false, unsaved: new Set(['exercises']) })).toEqual({ kind: 'readOnly' })
  })

  it('schedules a save on a change, keeping the failed Stores to retry and the view it changed from', async () => {
    const view = await viewNow()
    expect(nextSaveState({ kind: 'clean' }, { kind: 'changed', before: view })).toEqual({ kind: 'scheduled', since: view, retry: NONE })
    const failed: SaveState = { kind: 'failed', stores: new Set(['equipment']) }
    expect(nextSaveState(failed, { kind: 'changed', before: view })).toEqual({ kind: 'scheduled', since: view, retry: new Set(['equipment']) })
    const scheduled = nextSaveState({ kind: 'clean' }, { kind: 'changed', before: view })
    expect(nextSaveState(scheduled, { kind: 'changed', before: { ...view } })).toBe(scheduled)
    expect(nextSaveState({ kind: 'readOnly' }, { kind: 'changed', before: view })).toEqual({ kind: 'readOnly' })
  })

  it('is clean after a save that wrote everything and failed on the Stores it could not', async () => {
    const scheduled: SaveState = { kind: 'scheduled', since: await viewNow(), retry: NONE }
    expect(nextSaveState(scheduled, { kind: 'saved', unsaved: NONE })).toEqual({ kind: 'clean' })
    expect(nextSaveState(scheduled, { kind: 'saved', unsaved: new Set(['settings']) })).toEqual({ kind: 'failed', stores: new Set(['settings']) })
    expect(nextSaveState({ kind: 'failed', stores: new Set(['settings']) }, { kind: 'saved', unsaved: NONE })).toEqual({ kind: 'clean' })
  })

  it('saves nothing when clean or read only, retries the failed Stores, and adds the Stores that changed since the view it was scheduled from', async () => {
    const view = await viewNow()
    expect(storesDue({ kind: 'clean' }, view)).toBeNull()
    expect(storesDue({ kind: 'readOnly' }, view)).toBeNull()
    expect(storesDue({ kind: 'failed', stores: new Set(['workoutPlans']) }, view)).toEqual(new Set(['workoutPlans']))
    const changed = { ...view, equipment: { ...view.equipment }, workouts: { ...view.workouts, activePlanId: null } }
    expect(storesDue({ kind: 'scheduled', since: view, retry: new Set(['settings']) }, changed)).toEqual(new Set(['settings', 'equipment', 'workoutPlans']))
    expect(storesDue({ kind: 'scheduled', since: view, retry: NONE }, view)).toEqual(NONE)
  })
})
