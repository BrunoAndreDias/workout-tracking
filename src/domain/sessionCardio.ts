import type { PlannedCardio, SessionCardio, WorkoutSession } from './workouts.ts'

export const cardioFromPlan = ({ minutes, at }: PlannedCardio): SessionCardio => ({ done: false, minutes, at })

export const countedCardioMinutes = (session: WorkoutSession): number => (session.cardio?.done && session.cardio.minutes >= 1 ? session.cardio.minutes : 0)
