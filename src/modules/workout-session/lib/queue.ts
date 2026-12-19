import type { ExerciseId } from '../../../domain/types.ts'
import type { CardRow, ExerciseRow, SessionCard, SupersetBlock } from './card.ts'
import { roundTick } from './round.ts'

export type FocusPick = { readonly kind: 'exercise'; readonly exerciseId: ExerciseId } | { readonly kind: 'cardio' }

export interface SupersetGroup {
  readonly kind: 'superset'
  readonly rows: readonly ExerciseRow[]
  readonly pick: FocusPick
}

export type UpNext = CardRow | SupersetGroup

export interface FocusQueue {
  readonly upNext: readonly UpNext[]
  readonly finished: readonly CardRow[]
}

interface DockRound {
  readonly then: string | null
}

export type DockAction =
  | { readonly kind: 'set'; readonly setNumber: number; readonly canTick: boolean; readonly round: DockRound | null }
  | { readonly kind: 'cardio'; readonly canTick: boolean }
  | { readonly kind: 'continue' }
  | { readonly kind: 'finish' }

const CARDIO: FocusPick = { kind: 'cardio' }

export function samePick(a: FocusPick | null, b: FocusPick | null): boolean {
  if (a === null || b === null) return a === b
  return a.kind === 'cardio' ? b.kind === 'cardio' : b.kind === 'exercise' && a.exerciseId === b.exerciseId
}

export const pickOf = (row: CardRow): FocusPick => (row.kind === 'cardio' ? CARDIO : { kind: 'exercise', exerciseId: row.exercise.exerciseId })

const pendingSets = (row: CardRow): number => (row.kind === 'cardio' ? 0 : row.exercise.sets.filter((set) => !set.done).length)

const isPending = (row: CardRow): boolean => (row.kind === 'cardio' ? !row.cardio.done : pendingSets(row) > 0)

export const isPendingRow = (row: CardRow | undefined): boolean => row !== undefined && isPending(row)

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

const exercisePick = (exerciseId: ExerciseId): FocusPick => ({ kind: 'exercise', exerciseId })

export function blockOf(card: SessionCard, pick: FocusPick | null): SupersetBlock | undefined {
  if (pick?.kind !== 'exercise') return undefined
  return card.blocks.find((block) => block.progress.some((m) => m.exerciseId === pick.exerciseId))
}

export function pickAfterTick(card: SessionCard, ticked: FocusPick): FocusPick | null {
  const block = blockOf(card, ticked)
  if (block && ticked.kind === 'exercise') {
    const tick = roundTick(block.progress, ticked.exerciseId)
    if (tick.kind === 'inside') return exercisePick(tick.next)
    if (tick.kind === 'ends' && tick.next !== null) return exercisePick(tick.next)
  }
  const row = currentRow(card.rows, ticked)
  return row && pendingSets(row) > 1 ? ticked : firstPendingExcept(card.rows, ticked)
}

const activeIds = (block: SupersetBlock | undefined): ReadonlySet<ExerciseId> => new Set(block?.members.filter((m) => m.state !== 'out').map((m) => m.exercise.exerciseId))

function groupOf(card: SessionCard, pending: readonly CardRow[], row: CardRow): SupersetGroup | null {
  if (row.kind === 'cardio') return null
  const block = card.blocks.find((b) => b.progress.some((m) => m.exerciseId === row.exercise.exerciseId))
  const open = new Set(pending.flatMap((r) => (r.kind === 'exercise' ? [r.exercise.exerciseId] : [])))
  const rows = block?.members.map((m) => m.exercise).filter((lift) => open.has(lift.exerciseId)) ?? []
  const first = rows[0]
  if (!block || first === undefined || rows.length < 2) return null
  return { kind: 'superset', rows, pick: exercisePick(block.toGo[0] ?? first.exerciseId) }
}

export function queueAround(card: SessionCard, current: FocusPick | null): FocusQueue {
  const inBlock = activeIds(blockOf(card, current))
  const others = card.rows.filter((row) => !samePick(pickOf(row), current) && !(row.kind === 'exercise' && inBlock.has(row.exercise.exerciseId)))
  const pending = others.filter(isPending)
  const grouped = new Set<ExerciseId>()
  const upNext = pending.flatMap((row): UpNext[] => {
    if (row.kind === 'exercise' && grouped.has(row.exercise.exerciseId)) return []
    const group = groupOf(card, pending, row)
    if (!group) return [row]
    for (const lift of group.rows) grouped.add(lift.exerciseId)
    return [group]
  })
  return { upNext, finished: others.filter((row) => !isPending(row)) }
}

export function dockAction(card: SessionCard, current: FocusPick | null): DockAction {
  const row = currentRow(card.rows, current)
  if (row?.kind === 'cardio' && !row.cardio.done) return { kind: 'cardio', canTick: row.cardio.canTick }
  if (row?.kind === 'exercise') {
    const index = row.exercise.sets.findIndex((set) => !set.done)
    const set = row.exercise.sets[index]
    if (set) return { kind: 'set', setNumber: index + 1, canTick: set.canTick, round: roundAfter(card, row.exercise.exerciseId) }
  }
  return card.rows.some(isPending) ? { kind: 'continue' } : { kind: 'finish' }
}

function roundAfter(card: SessionCard, exerciseId: ExerciseId): DockRound | null {
  const block = blockOf(card, exercisePick(exerciseId))
  if (!block) return null
  const tick = roundTick(block.progress, exerciseId)
  const next = tick.kind === 'inside' ? block.members.find((m) => m.exercise.exerciseId === tick.next) : undefined
  return { then: next?.exercise.name ?? null }
}
