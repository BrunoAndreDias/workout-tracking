import { cardioRows } from '../../../domain/cardioRows.ts'
import { MUSCLE_GROUPS } from '../../../domain/anatomy.ts'
import { doneMuscleSets } from '../../../domain/muscles.ts'
import type { DayMuscle } from '../../../domain/muscles.ts'
import type { TimedNote } from '../../../domain/notes.ts'
import { countedCardioMinutes } from '../../../domain/sessionCardio.ts'
import type { RirTargets } from '../../../domain/progression.ts'
import type { ExerciseId } from '../../../domain/types.ts'
import { kgText, rangeText, roundKg } from '../../../domain/numbers.ts'
import { doneSets, isPainful, loggedCounts } from '../../../domain/workouts.ts'
import type { LoggedSet, PlannedAtStart, RirTarget, Role, SessionExercise, SetTarget, WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'
import { aimedRir, rirInTarget } from '../../suggested-target/rirInTarget.ts'
import { readLast, readReason, reasonWord } from '../../suggested-target/reason.ts'
import type { LastSession } from '../../suggested-target/reason.ts'
import { startingRole } from '../../workout-plan/startingRole.ts'
import { originOf, plannedOf } from './kept.ts'
import type { SessionOrigin } from './kept.ts'
import { progressOf, roundOf } from './round.ts'
import type { MemberProgress } from './round.ts'
import { canTickCardio, canTickSet } from './tick.ts'

const DIAL_RIRS = [0, 1, 2, 3, 4, 5] as const
const TOP_RIR = DIAL_RIRS[DIAL_RIRS.length - 1]
const START_WITH_NO_TARGET = 2

type SetRow = LoggedSet & { readonly canTick: boolean }

interface DialRir {
  readonly rir: number
  readonly inTarget: boolean
}

interface TargetLines {
  readonly today: string | null
  readonly badge: string | null
  readonly last: string | null
  readonly change: string | null
  readonly aim: string | null
}

export interface ExerciseRow {
  readonly exerciseId: ExerciseId
  readonly name: string
  readonly role: Role | null
  readonly restRole: Role
  readonly sets: readonly SetRow[]
  readonly done: number
  readonly complete: boolean
  readonly rir: number | null
  readonly dial: readonly DialRir[]
  readonly dialStart: number
  readonly pain: number | null
  readonly painful: boolean
  readonly target: TargetLines | null
  readonly note: TimedNote | undefined
  readonly afterEffects: number
}

export interface CardioRow {
  readonly done: boolean
  readonly minutes: number | null
  readonly canTick: boolean
}

export type CardRow = { readonly kind: 'exercise'; readonly exercise: ExerciseRow } | { readonly kind: 'cardio'; readonly cardio: CardioRow }

interface Tally {
  readonly done: number
  readonly total: number
  readonly cardioMinutes: number
  readonly muscles: readonly DayMuscle[]
}

type BlockState = 'ticked' | 'toGo' | 'out'

interface BlockMember {
  readonly exercise: ExerciseRow
  readonly state: BlockState
  readonly place: number | null
}

export interface SupersetBlock {
  readonly members: readonly BlockMember[]
  readonly progress: readonly MemberProgress[]
  readonly round: number
  readonly rounds: number
  readonly toGo: readonly ExerciseId[]
}

export interface SessionCard {
  readonly rows: readonly CardRow[]
  readonly tally: Tally
  readonly blocks: readonly SupersetBlock[]
}

function setRow(set: LoggedSet): SetRow {
  return { ...set, canTick: canTickSet(set) }
}

const loadText = (kg: number | null) => (kg === null ? 'peso corporal' : kgText(kg))
const signed = (n: number, text: string) => `${n > 0 ? '+' : '−'}${text}`

function sinceLast(today: SetTarget, last: LastSession): string | null {
  const kg = roundKg((today.kg ?? 0) - (last.kg ?? 0))
  if (kg !== 0) return signed(kg, kgText(Math.abs(kg)))
  const reps = today.reps - (last.reps.at(-1) ?? today.reps)
  return reps === 0 ? null : signed(reps, Math.abs(reps) === 1 ? '1 rep' : `${Math.abs(reps)} reps`)
}

function targetLines(exercise: SessionExercise, planned: PlannedAtStart | null, rirTarget: RirTarget | null): TargetLines | null {
  const { change, last } = exercise.reason === undefined ? { change: null, last: null } : readReason(exercise.reason)
  const aimParts = [planned && `alvo ${rangeText(planned.reps)}`, rirTarget && `RIR ${rangeText(rirTarget)}`].filter((part) => part !== null)
  const aim = aimParts.length > 0 ? aimParts.join(' · ') : null
  const { target } = exercise
  const read = last === null ? null : readLast(last)
  const lastLine = last === null ? null : read === null ? last : `Última vez ${loadText(read.kg)} × ${read.reps.join(', ')}`
  const badge = (target && read && sinceLast(target, read)) ?? (change === null ? null : reasonWord(change))
  if (target === undefined && change === null && lastLine === null && aim === null) return null
  return { today: target ? `Hoje ${loadText(target.kg)} × ${target.reps}` : null, badge: target ? badge : null, last: lastLine, change, aim }
}

function exerciseRow(origin: SessionOrigin, exercise: SessionExercise, light: boolean, rir: RirTargets, afterEffects: number, nameOf: (id: ExerciseId) => string): ExerciseRow {
  const { exerciseId, sets } = exercise
  const done = doneSets(exercise)
  const planned = plannedOf(origin, exercise)
  const rirTarget = aimedRir(exercise.target, planned?.role ?? null, light, rir)
  return {
    exerciseId,
    name: nameOf(exerciseId),
    role: planned?.role ?? null,
    restRole: planned?.role ?? startingRole(nameOf(exerciseId)),
    sets: sets.map(setRow),
    done,
    complete: sets.length > 0 && done === sets.length,
    rir: exercise.rir ?? null,
    dial: DIAL_RIRS.map((rir) => ({ rir, inTarget: rirTarget !== null && rirInTarget(rir, rirTarget) })),
    dialStart: rirTarget === null ? START_WITH_NO_TARGET : Math.min(rirTarget.max, TOP_RIR),
    pain: exercise.pain ?? null,
    painful: isPainful(exercise.pain),
    target: targetLines(exercise, planned, rirTarget),
    note: exercise.note,
    afterEffects,
  }
}

function tally(session: WorkoutSession, nameOf: (id: ExerciseId) => string): Tally {
  const trained = doneMuscleSets([session], nameOf).muscles
  return {
    done: loggedCounts(session).sets,
    total: session.exercises.reduce((n, e) => n + e.sets.length, 0),
    cardioMinutes: countedCardioMinutes(session),
    muscles: MUSCLE_GROUPS.flatMap((muscle) => {
      const sets = trained.get(muscle) ?? 0
      return sets > 0 ? [{ muscle, sets }] : []
    }),
  }
}

function describeBlocks(session: WorkoutSession, rows: readonly CardRow[]): readonly SupersetBlock[] {
  const lifts = new Map(rows.flatMap((row) => (row.kind === 'exercise' ? [[row.exercise.exerciseId, row.exercise] as const] : [])))
  return (session.supersets ?? []).map((superset) => {
    const progress = progressOf(superset, session.exercises)
    const round = roundOf(progress)
    const states = progress.map((m): BlockState => (round.ticked.includes(m.exerciseId) ? 'ticked' : round.toGo.includes(m.exerciseId) ? 'toGo' : 'out'))
    const places = states.map((state, i) => (state === 'out' ? null : states.slice(0, i + 1).filter((s) => s !== 'out').length))
    const members = progress.flatMap((m, i) => {
      const exercise = lifts.get(m.exerciseId)
      return exercise ? [{ exercise, state: states[i] ?? 'out', place: places[i] ?? null }] : []
    })
    return { members, progress, round: round.number, rounds: round.rounds, toGo: round.toGo }
  })
}

export function describeSession(session: WorkoutSession, plans: readonly WorkoutPlan[], lightFor: (exerciseId: ExerciseId) => boolean, rir: RirTargets, nameOf: (id: ExerciseId) => string): SessionCard {
  const origin = originOf(session, plans)
  const rows = cardioRows(session.exercises, session.cardio).map((row): CardRow => {
    if (row.kind === 'cardio') return { kind: 'cardio', cardio: { done: row.cardio.done, minutes: row.cardio.minutes, canTick: canTickCardio(row.cardio) } }
    const { exercise } = row
    return { kind: 'exercise', exercise: exerciseRow(origin, exercise, lightFor(exercise.exerciseId), rir, session.after?.filter((a) => a.exerciseId === exercise.exerciseId).length ?? 0, nameOf) }
  })
  return { rows, tally: tally(session, nameOf), blocks: describeBlocks(session, rows) }
}

export type ExerciseFold = 'open' | 'folded'

export interface CardFolds {
  readonly open: ReadonlySet<ExerciseId>
  readonly seen: ReadonlySet<ExerciseId>
}

export type FoldEvent =
  | { readonly type: 'tick'; readonly exerciseId: ExerciseId; readonly index: number }
  | { readonly type: 'open'; readonly exerciseId: ExerciseId }
  | { readonly type: 'fold'; readonly exerciseId: ExerciseId }

const liftsOf = (rows: readonly CardRow[]): readonly ExerciseRow[] => rows.flatMap((row) => (row.kind === 'exercise' ? [row.exercise] : []))
const hasPending = (lift: ExerciseRow) => lift.sets.some((set) => !set.done)

export function foldsAtStart(rows: readonly CardRow[]): CardFolds {
  const lifts = liftsOf(rows)
  const first = lifts.find(hasPending)
  return { open: new Set(first ? [first.exerciseId] : []), seen: new Set(lifts.map((lift) => lift.exerciseId)) }
}

export const foldOf = (folds: CardFolds, lift: ExerciseRow): ExerciseFold => (folds.open.has(lift.exerciseId) || !folds.seen.has(lift.exerciseId) ? 'open' : 'folded')

export function foldsAfter(folds: CardFolds, rows: readonly CardRow[], event: FoldEvent): CardFolds {
  const lifts = liftsOf(rows)
  const open = new Set(lifts.filter((lift) => foldOf(folds, lift) === 'open').map((lift) => lift.exerciseId))
  const next = (): CardFolds => ({ open, seen: new Set(lifts.map((lift) => lift.exerciseId)) })
  switch (event.type) {
    case 'open':
      open.add(event.exerciseId)
      return next()
    case 'fold':
      open.delete(event.exerciseId)
      return next()
    case 'tick': {
      const lift = lifts.find((l) => l.exerciseId === event.exerciseId)
      const set = lift?.sets[event.index]
      if (!lift || !set?.canTick) return folds
      open.add(lift.exerciseId)
      if (set.done) return next()
      for (const other of lifts) if (other !== lift && other.complete) open.delete(other.exerciseId)
      const following = lift.done + 1 === lift.sets.length ? lifts.find((l) => l !== lift && hasPending(l)) : undefined
      if (following) open.add(following.exerciseId)
      return next()
    }
  }
}
