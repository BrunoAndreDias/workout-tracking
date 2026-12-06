import { catalogEntry } from './exerciseCatalog.ts'
import { MUSCLES } from './catalogEntries.ts'
import type { Muscle } from './catalogEntries.ts'
import type { ExerciseId } from './types.ts'
import { doneSets } from './workouts.ts'
import type { WorkoutDay, WorkoutSession } from './workouts.ts'

interface NamedSets {
  readonly name: string
  readonly sets: number
}

interface MuscleSets {
  readonly muscles: ReadonlyMap<Muscle, number>
  readonly ungrouped: readonly NamedSets[]
}

export const primaryMuscles = (name: string): readonly Muscle[] | null => catalogEntry(name)?.primary ?? null

function muscleSets(items: readonly NamedSets[]): MuscleSets {
  const muscles = new Map(MUSCLES.map((m) => [m, 0]))
  const ungrouped = new Map<string, number>()
  for (const { name, sets } of items) {
    if (sets === 0) continue
    const primary = primaryMuscles(name)
    if (!primary) ungrouped.set(name, (ungrouped.get(name) ?? 0) + sets)
    else for (const m of primary) muscles.set(m, (muscles.get(m) ?? 0) + sets)
  }
  return { muscles, ungrouped: [...ungrouped].map(([name, n]) => ({ name, sets: n })) }
}

const planned = (day: WorkoutDay, nameOf: (id: ExerciseId) => string): NamedSets[] => day.exercises.map((p) => ({ name: nameOf(p.exerciseId), sets: p.sets }))

export const doneMuscleSets = (sessions: readonly WorkoutSession[], nameOf: (id: ExerciseId) => string): MuscleSets =>
  muscleSets(sessions.flatMap((s) => s.exercises.map((e) => ({ name: nameOf(e.exerciseId), sets: doneSets(e) }))))

export interface DayMuscle {
  readonly muscle: Muscle
  readonly sets: number
}

export function dayMuscleSets(day: WorkoutDay, nameOf: (id: ExerciseId) => string): DayMuscle[] {
  const { muscles } = muscleSets(planned(day, nameOf))
  return MUSCLES.filter((m) => (muscles.get(m) ?? 0) > 0).map((muscle) => ({ muscle, sets: muscles.get(muscle) ?? 0 }))
}

export interface MuscleVolume {
  readonly muscle: Muscle
  readonly sets: number
  readonly days: readonly string[]
}

interface BlockMuscles {
  readonly muscles: readonly MuscleVolume[]
  readonly ungrouped: readonly NamedSets[]
}

export function blockMuscles(days: readonly WorkoutDay[], nameOf: (id: ExerciseId) => string): BlockMuscles {
  const week = muscleSets(days.flatMap((d) => planned(d, nameOf)))
  const trains = days.map((d) => ({ name: d.name, muscles: dayMuscleSets(d, nameOf).map((m) => m.muscle) }))
  return {
    muscles: MUSCLES.map((muscle) => ({ muscle, sets: week.muscles.get(muscle) ?? 0, days: trains.filter((d) => d.muscles.includes(muscle)).map((d) => d.name) })),
    ungrouped: week.ungrouped,
  }
}
