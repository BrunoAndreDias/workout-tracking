import type { ExerciseId } from '../../../domain/types.ts'
import type { CardRow } from './card.ts'

export type FocusPick = { readonly kind: 'exercise'; readonly exerciseId: ExerciseId } | { readonly kind: 'cardio' }

export interface FocusQueue {
  readonly upNext: readonly CardRow[]
  readonly finished: readonly CardRow[]
}

export type DockAction =
  | { readonly kind: 'set'; readonly setNumber: number; readonly canTick: boolean }
  | { readonly kind: 'cardio'; readonly canTick: boolean }
  | { readonly kind: 'continue' }
  | { readonly kind: 'finish' }

const CARDIO: FocusPick = { kind: 'cardio' }

function samePick(a: FocusPick | null, b: FocusPick | null): boolean {
  if (a === null || b === null) return a === b
  return a.kind === 'cardio' ? b.kind === 'cardio' : b.kind === 'exercise' && a.exerciseId === b.exerciseId
}

export const pickOf = (row: CardRow): FocusPick => (row.kind === 'cardio' ? CARDIO : { kind: 'exercise', exerciseId: row.exercise.exerciseId })

const pendingSets = (row: CardRow): number => (row.kind === 'cardio' ? 0 : row.exercise.sets.filter((set) => !set.done).length)

const isPending = (row: CardRow): boolean => (row.kind === 'cardio' ? !row.cardio.done : pendingSets(row) > 0)

export const currentRow = (rows: readonly CardRow[], pick: FocusPick | null): CardRow | undefined => rows.find((row) => samePick(pickOf(row), pick))

const firstPendingExcept = (rows: readonly CardRow[], except: FocusPick | null): FocusPick | null => {
  const row = rows.find((r) => isPending(r) && !samePick(pickOf(r), except))
  return row ? pickOf(row) : null
}

export function startingPick(rows: readonly CardRow[]): FocusPick | null {
  const exercise = rows.find((row) => row.kind === 'exercise' && isPending(row))
  const row = exercise ?? rows.find(isPending)
  return row ? pickOf(row) : null
}

export function currentPick(rows: readonly CardRow[], chosen: FocusPick | null): FocusPick | null {
  return currentRow(rows, chosen) ? chosen : firstPendingExcept(rows, null)
}

export function pickAfterTick(rows: readonly CardRow[], ticked: FocusPick): FocusPick | null {
  const row = currentRow(rows, ticked)
  return row && pendingSets(row) > 1 ? ticked : firstPendingExcept(rows, ticked)
}

export function queueAround(rows: readonly CardRow[], current: FocusPick | null): FocusQueue {
  const others = rows.filter((row) => !samePick(pickOf(row), current))
  return { upNext: others.filter(isPending), finished: others.filter((row) => !isPending(row)) }
}

export function dockAction(rows: readonly CardRow[], current: FocusPick | null): DockAction {
  const row = currentRow(rows, current)
  if (row?.kind === 'cardio' && !row.cardio.done) return { kind: 'cardio', canTick: row.cardio.canTick }
  if (row?.kind === 'exercise') {
    const index = row.exercise.sets.findIndex((set) => !set.done)
    const set = row.exercise.sets[index]
    if (set) return { kind: 'set', setNumber: index + 1, canTick: set.canTick }
  }
  return rows.some(isPending) ? { kind: 'continue' } : { kind: 'finish' }
}
