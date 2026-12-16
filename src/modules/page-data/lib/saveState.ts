import type { EquipmentState } from '../../equipment/equipment.ts'
import type { WorkoutState } from '../../../domain/workouts.ts'
import type { Settings } from '../../settings/settings.ts'
import type { StoreName } from '../../storage/session.ts'

export interface PageView {
  readonly workouts: WorkoutState
  readonly equipment: EquipmentState
  readonly settings: Settings
}

export type SaveState =
  | { readonly kind: 'opening' }
  | { readonly kind: 'readOnly' }
  | { readonly kind: 'clean' }
  | { readonly kind: 'scheduled'; readonly since: PageView; readonly retry: ReadonlySet<StoreName> }
  | { readonly kind: 'failed'; readonly stores: ReadonlySet<StoreName> }

type SaveEvent =
  | { readonly kind: 'opened'; readonly mayChange: boolean; readonly unsaved: ReadonlySet<StoreName> }
  | { readonly kind: 'changed'; readonly before: PageView }
  | { readonly kind: 'saved'; readonly unsaved: ReadonlySet<StoreName> }

const NONE: ReadonlySet<StoreName> = new Set()

const afterSaving = (unsaved: ReadonlySet<StoreName>): SaveState => (unsaved.size > 0 ? { kind: 'failed', stores: unsaved } : { kind: 'clean' })

function afterChange(state: SaveState, before: PageView): SaveState {
  switch (state.kind) {
    case 'opening':
    case 'readOnly':
    case 'scheduled':
      return state
    case 'clean':
      return { kind: 'scheduled', since: before, retry: NONE }
    case 'failed':
      return { kind: 'scheduled', since: before, retry: state.stores }
  }
}

export function nextSaveState(state: SaveState, event: SaveEvent): SaveState {
  switch (event.kind) {
    case 'opened':
      return event.mayChange ? afterSaving(event.unsaved) : { kind: 'readOnly' }
    case 'changed':
      return afterChange(state, event.before)
    case 'saved':
      return state.kind === 'opening' || state.kind === 'readOnly' ? state : afterSaving(event.unsaved)
  }
}

function changedStores(from: PageView, to: PageView): StoreName[] {
  const was = from.workouts
  const { workouts } = to
  const changed: StoreName[] = []
  if (workouts.exercises !== was.exercises) changed.push('exercises')
  if (workouts.plans !== was.plans || workouts.activePlanId !== was.activePlanId) changed.push('workoutPlans')
  if (workouts.sessions !== was.sessions) changed.push('workoutSessions')
  if (to.equipment !== from.equipment) changed.push('equipment')
  if (to.settings !== from.settings) changed.push('settings')
  return changed
}

export function storesDue(state: SaveState, current: () => PageView): ReadonlySet<StoreName> | null {
  switch (state.kind) {
    case 'opening':
    case 'readOnly':
    case 'clean':
      return null
    case 'failed':
      return state.stores
    case 'scheduled':
      return new Set([...state.retry, ...changedStores(state.since, current())])
  }
}
