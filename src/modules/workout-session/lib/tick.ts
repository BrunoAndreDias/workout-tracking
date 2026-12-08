import type { DoneSet, LoggedSet, SessionCardio } from '../../../domain/workouts.ts'

export const tickedSet = (set: LoggedSet): DoneSet | null => (set.reps === null ? null : { ...set, done: true, reps: set.reps })

export const tickedCardio = (cardio: SessionCardio): SessionCardio | null => (cardio.minutes === null ? null : { ...cardio, done: true, minutes: cardio.minutes })

export const canTickSet = (set: LoggedSet): boolean => set.done || tickedSet(set) !== null

export const canTickCardio = (cardio: SessionCardio): boolean => cardio.done || tickedCardio(cardio) !== null
