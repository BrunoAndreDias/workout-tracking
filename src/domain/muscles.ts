import { catalogEntry, MUSCLE_LABEL } from './exerciseCatalog.ts'
import type { Muscle } from './catalogEntries.ts'
import type { ExerciseId } from './types.ts'
import { doneSets } from './workouts.ts'
import type { WorkoutDay, WorkoutSession } from './workouts.ts'

export const MUSCLES = Object.keys(MUSCLE_LABEL) as Muscle[]

interface NamedSets {
  readonly name: string
  readonly sets: number
}

interface MuscleSets {
  readonly muscles: Readonly<Record<Muscle, number>>
  readonly ungrouped: readonly NamedSets[]
}

function muscleSets(items: readonly NamedSets[]): MuscleSets {
  const muscles = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>
  const ungrouped = new Map<string, number>()
  for (const { name, sets } of items) {
    if (sets === 0) continue
    const entry = catalogEntry(name)
    if (!entry) ungrouped.set(name, (ungrouped.get(name) ?? 0) + sets)
    else for (const m of entry.primary) muscles[m] += sets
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
  return MUSCLES.filter((m) => muscles[m] > 0).map((muscle) => ({ muscle, sets: muscles[muscle] }))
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
    muscles: MUSCLES.map((muscle) => ({ muscle, sets: week.muscles[muscle], days: trains.filter((d) => d.muscles.includes(muscle)).map((d) => d.name) })),
    ungrouped: week.ungrouped,
  }
}
