type Brand<T, B extends string> = T & { readonly __brand: B }

export type IsoDate = Brand<string, 'IsoDate'>
export type LocalDateTime = Brand<string, 'LocalDateTime'>
export type Time = Brand<string, 'Time'>
export type ExerciseId = Brand<string, 'ExerciseId'>
export type WorkoutPlanId = Brand<string, 'WorkoutPlanId'>
export type WorkoutDayId = Brand<string, 'WorkoutDayId'>
export type WorkoutBlockId = Brand<string, 'WorkoutBlockId'>
export type WorkoutSessionId = Brand<string, 'WorkoutSessionId'>
export type CustomEquipmentId = Brand<`mat:${string}`, 'CustomEquipmentId'>
export type GymId = Brand<string, 'GymId'>
