import type { LoadBand } from '../../domain/progression.ts'
import type { ExerciseId, IsoDate } from '../../domain/types.ts'
import type { WorkoutBlock, WorkoutPlan, WorkoutSession } from '../../domain/workouts.ts'
import type { PainState } from './lib/pain.ts'
import { painsIn } from './lib/pain.ts'
import { lastWeekOf } from './lib/lastWeek.ts'
import type { LastWeek } from './lib/lastWeek.ts'
import { exerciseRuns } from './lib/runs.ts'
import { earlyLightWeeks, lightOfWeek, targetWeek, untrainedEarlyLight } from './lib/earlyLight.ts'
import type { LightMark } from './lib/earlyLight.ts'
import { isLightFor, isNextWeekLight, lightWeeksOf, partialLightWeeksOf } from './lib/lightWeeks.ts'
import { blockPosition, plannedBlock } from './lib/position.ts'
import { dayAges, selectedDay } from './lib/selectedDay.ts'
import type { BlockPosition, BlockState } from './lib/state.ts'
import { trainingWeeks } from './lib/trainingWeeks.ts'
import type { TrainingWeeks } from './lib/trainingWeeks.ts'

export { naturalLightWeeks, startingSets } from './lib/lightWeeks.ts'
export type { LastWeekMove } from './lib/lastWeek.ts'
export type { PainState } from './lib/pain.ts'
export type { BlockChange, BlockState, DueRun, RunReview, RunState } from './lib/state.ts'

export const lightFor = (state: Pick<BlockState, 'light' | 'lightExercises'>, exerciseId: ExerciseId): boolean => isLightFor({ all: state.light, exerciseIds: state.lightExercises }, exerciseId)

const NO_MARKS: readonly LightMark[] = []

interface LightAhead {
  readonly marks: readonly LightMark[]
  readonly ahead: readonly LightMark[]
  readonly upcoming: boolean
}

function lightAhead(plan: WorkoutPlan, sessions: readonly WorkoutSession[], trained: TrainingWeeks, position: BlockPosition, date: IsoDate): LightAhead {
  if (position.kind !== 'inBlock' || plan.earlyLight.length === 0) return { marks: NO_MARKS, ahead: NO_MARKS, upcoming: false }
  const { marks, upcoming } = earlyLightWeeks(plan, sessions, trained, position, date)
  const next = position.week + 1
  return { marks, ahead: position.week >= position.block.weeks ? NO_MARKS : upcoming.map((exerciseIds) => ({ week: next, exerciseIds })), upcoming: upcoming.length > 0 }
}

export function blockState(plan: WorkoutPlan, sessions: readonly WorkoutSession[], date: IsoDate): BlockState {
  const trained = trainingWeeks(sessions, date)
  const position = blockPosition(plan, trained, date)
  const block = plannedBlock(plan, position)
  const days = dayAges(plan, block, sessions, date)
  const { marks, ahead, upcoming } = lightAhead(plan, sessions, trained, position, date)
  const now = lightOfWeek(block, position.kind === 'inBlock' ? position.week : null, marks)
  return {
    position,
    block,
    light: now.all,
    lightExercises: now.exerciseIds,
    nextLight: isNextWeekLight(plan, position, [...marks, ...ahead], upcoming),
    lightWeeks: lightWeeksOf(block, [...marks, ...ahead]),
    partialLightWeeks: partialLightWeeksOf(block, [...marks, ...ahead]),
    days,
    selectedDay: selectedDay(days),
    runs: exerciseRuns(block, sessions, trained, position.kind === 'inBlock' ? position.week : 1),
  }
}

export interface EarlyLightOffer {
  readonly from: IsoDate
  readonly lands: 'thisWeek' | 'nextWeek'
  readonly landsIn: WorkoutBlock
  readonly available: boolean
  readonly cancel: IsoDate | null
}

function offerOf(plan: WorkoutPlan, sessions: readonly WorkoutSession[], trained: TrainingWeeks, position: BlockPosition, date: IsoDate): EarlyLightOffer | null {
  if (position.kind !== 'inBlock') return null
  const { from, lands } = targetWeek(sessions, date)
  const cancel = untrainedEarlyLight(plan, sessions, date)
  const { marks } = lightAhead(plan, sessions, trained, position, date)
  const taken = lightOfWeek(position.block, position.week, marks).all
  const blocks: readonly WorkoutBlock[] = plan.blocks
  const nextBlock = blocks[(blocks.indexOf(position.block) + 1) % blocks.length]
  const landsIn = lands === 'nextWeek' && position.week >= position.block.weeks ? nextBlock : position.block
  return { from, lands, landsIn, cancel, available: cancel === null && !taken }
}

export function earlyLightOffer(plan: WorkoutPlan, sessions: readonly WorkoutSession[], date: IsoDate): EarlyLightOffer | null {
  const trained = trainingWeeks(sessions, date)
  return offerOf(plan, sessions, trained, blockPosition(plan, trained, date), date)
}

interface LastWeekPanelState {
  readonly week: LastWeek
  readonly block: WorkoutBlock
  readonly offer: EarlyLightOffer | null
}

export function lastWeekPanel(plan: WorkoutPlan, sessions: readonly WorkoutSession[], today: IsoDate): LastWeekPanelState {
  const trained = trainingWeeks(sessions, today)
  const position = blockPosition(plan, trained, today)
  return { week: lastWeekOf((week) => currentBlock(plan, sessions, week), sessions, today), block: plannedBlock(plan, position), offer: offerOf(plan, sessions, trained, position, today) }
}

const currentBlock = (plan: WorkoutPlan, sessions: readonly WorkoutSession[], date: IsoDate): WorkoutBlock => plannedBlock(plan, blockPosition(plan, trainingWeeks(sessions, date), date))

export const lastWeek = (plan: WorkoutPlan, sessions: readonly WorkoutSession[], today: IsoDate): LastWeek => lastWeekOf((week) => currentBlock(plan, sessions, week), sessions, today)

export function painStates(plan: WorkoutPlan, sessions: readonly WorkoutSession[], today: IsoDate, bands: readonly LoadBand[]): PainState[] {
  return painsIn(currentBlock(plan, sessions, today), sessions, today, bands)
}
