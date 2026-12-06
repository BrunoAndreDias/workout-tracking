export const EPLEY_REPS = 30

export const estimatedOneRepMax = (kg: number, reps: number): number => kg * (1 + reps / EPLEY_REPS)
