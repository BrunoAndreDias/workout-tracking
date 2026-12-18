export const REGION_IDS = ['traps', 'delt-front', 'delt-side', 'delt-rear', 'chest-upper', 'chest', 'upper-back', 'lats', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'lower-back', 'glutes', 'quads', 'adductors', 'hamstrings', 'calves'] as const

export type Region = (typeof REGION_IDS)[number]

export interface Activation {
  readonly target: readonly Region[]
  readonly assist: readonly Region[]
}

export const a = (target: readonly Region[], assist: readonly Region[]): Activation => ({ target, assist })

export const flatPress = a(['chest'], ['delt-front', 'triceps'])
export const inclinePress = a(['chest-upper'], ['chest', 'delt-front', 'triceps'])
export const pushUp = a(['chest'], ['delt-front', 'triceps', 'abs'])
export const verticalPull = a(['lats'], ['upper-back', 'delt-rear', 'biceps', 'forearms'])
export const underhandPull = a(['lats', 'biceps'], ['upper-back', 'forearms'])
export const freeRow = a(['lats', 'upper-back'], ['delt-rear', 'biceps', 'lower-back', 'forearms'])
export const supportedRow = a(['upper-back', 'lats'], ['delt-rear', 'biceps', 'forearms'])
export const shrug = a(['traps'], ['forearms'])
export const seatedPress = a(['delt-front'], ['delt-side', 'triceps', 'chest-upper'])
export const standingPress = a(['delt-front'], ['delt-side', 'triceps', 'chest-upper', 'abs'])
export const uprightRow = a(['delt-side', 'traps'], ['delt-front', 'biceps'])
export const lateralRaise = a(['delt-side'], ['traps'])
export const frontRaise = a(['delt-front'], ['chest-upper', 'delt-side'])
export const rearDeltRow = a(['delt-rear'], ['upper-back', 'biceps'])
export const rearDeltRaise = a(['delt-rear'], ['upper-back'])
export const backSquat = a(['quads', 'glutes'], ['adductors', 'lower-back'])
export const frontSquat = a(['quads'], ['glutes', 'abs', 'upper-back'])
export const singleLeg = a(['quads', 'glutes'], ['adductors', 'hamstrings'])
export const legPress = a(['quads'], ['glutes', 'adductors'])
export const hinge = a(['hamstrings', 'glutes'], ['lower-back', 'adductors', 'forearms'])
export const sumo = a(['glutes', 'hamstrings', 'adductors'], ['quads', 'lower-back', 'traps', 'forearms'])
export const curl = a(['biceps'], ['forearms'])
export const closePress = a(['triceps'], ['chest', 'delt-front'])
export const extension = a(['triceps'], [])
export const crunch = a(['abs'], ['obliques'])
