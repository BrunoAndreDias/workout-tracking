import { addDays, mondayOf } from '../../../domain/dates.ts'
import { blockExercises } from '../../../domain/exerciseRuns.ts'
import type { ExerciseId, IsoDate } from '../../../domain/types.ts'
import { isDone } from '../../../domain/workouts.ts'
import type { WorkoutBlock, WorkoutPlan, WorkoutSession } from '../../../domain/workouts.ts'
import { blockPosition } from './position.ts'
import type { BlockPosition } from './state.ts'
import { trainingWeeks } from './trainingWeeks.ts'
import type { TrainingWeeks } from './trainingWeeks.ts'

export interface LightMark {
  readonly week: number
  readonly exerciseIds: readonly ExerciseId[] | null
}

export interface WeekLight {
  readonly all: boolean
  readonly exerciseIds: readonly ExerciseId[]
}

interface EarlyLightWeeks {
  readonly marks: readonly LightMark[]
  readonly upcoming: readonly (readonly ExerciseId[] | null)[]
}

type InBlock = Extract<BlockPosition, { kind: 'inBlock' }>

const hasDoneSet = (s: WorkoutSession): boolean => s.exercises.some((e) => e.sets.some(isDone))

export function lightOfWeek(block: WorkoutBlock, week: number | null, marks: readonly LightMark[]): WeekLight {
  if (week === null) return { all: block.lightEvery === 1, exerciseIds: [] }
  const natural = block.lightEvery !== null && week % block.lightEvery === 0
  const here = marks.filter((m) => m.week === week)
  const restart = marks.filter((m) => m.exerciseIds === null && m.week <= week).reduce<LightMark | null>((latest, m) => (latest === null || m.week > latest.week ? m : latest), null)
  const rhythm = restart === null ? natural : restart.week === week || (block.lightEvery !== null && (week - restart.week) % block.lightEvery === 0)
  if (rhythm || here.some((m) => m.exerciseIds === null)) return { all: true, exerciseIds: [] }
  const inBlock = blockExercises(block)
  return { all: false, exerciseIds: [...new Set(here.flatMap((m) => m.exerciseIds ?? []))].filter((id) => inBlock.includes(id)) }
}

export const isLightAt = (light: WeekLight): boolean => light.all || light.exerciseIds.length > 0

const firstTrainedWeek = (sessions: readonly WorkoutSession[], from: IsoDate): IsoDate | null =>
  sessions.reduce<IsoDate | null>((least, s) => {
    const week = mondayOf(s.date)
    return week >= from && (least === null || week < least) && hasDoneSet(s) ? week : least
  }, null)

export function earlyLightWeeks(plan: WorkoutPlan, sessions: readonly WorkoutSession[], trained: TrainingWeeks, position: InBlock, date: IsoDate): EarlyLightWeeks {
  const monday = mondayOf(date)
  const marks: LightMark[] = []
  const upcoming: (readonly ExerciseId[] | null)[] = []
  for (const mark of plan.earlyLight) {
    const landed = firstTrainedWeek(sessions, mark.from) ?? (monday >= mark.from ? monday : null)
    if (landed === null) {
      if (mark.from <= addDays(monday, 7)) upcoming.push(mark.exerciseIds)
      continue
    }
    if (landed > monday) continue
    const at = blockPosition(plan, landed === monday ? trained : trainingWeeks(sessions, landed), landed)
    if (at.kind === 'inBlock' && at.block === position.block && at.week + trained.since(landed) === position.week) marks.push({ week: at.week, exerciseIds: mark.exerciseIds })
  }
  return { marks, upcoming }
}

export function untrainedEarlyLight(plan: WorkoutPlan, sessions: readonly WorkoutSession[], date: IsoDate): IsoDate | null {
  const horizon = addDays(mondayOf(date), 7)
  const waiting = plan.earlyLight.filter((mark) => mark.from <= horizon && firstTrainedWeek(sessions, mark.from) === null)
  return waiting.at(-1)?.from ?? null
}

export const targetWeek = (sessions: readonly WorkoutSession[], date: IsoDate): { readonly from: IsoDate; readonly lands: 'thisWeek' | 'nextWeek' } => {
  const monday = mondayOf(date)
  const trainedNow = sessions.some((s) => mondayOf(s.date) === monday && hasDoneSet(s))
  return trainedNow ? { from: addDays(monday, 7), lands: 'nextWeek' } : { from: monday, lands: 'thisWeek' }
}
