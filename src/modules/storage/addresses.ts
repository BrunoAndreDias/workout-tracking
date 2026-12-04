export const STORE_NAMES = ['exercises', 'workoutPlans', 'workoutSessions', 'equipment'] as const

export type StoreName = (typeof STORE_NAMES)[number]

export const STORE_ADDRESS = {
  exercises: 'workout-tracking:exercises',
  workoutPlans: 'workout-tracking:workout-plans',
  workoutSessions: 'workout-tracking:workout-sessions',
  equipment: 'workout-tracking:equipment',
} as const satisfies Record<StoreName, string>

export type StoreAddress = (typeof STORE_ADDRESS)[keyof typeof STORE_ADDRESS]

export const STORE_ADDRESSES: readonly StoreAddress[] = STORE_NAMES.map((name) => STORE_ADDRESS[name])

export const isStoreAddress = (address: string): address is StoreAddress => STORE_ADDRESSES.some((known) => known === address)

export const DEVICE_ADDRESS = {
  theme: 'workout-tracking:theme',
  sync: 'workout-tracking:sync',
  syncedText: 'workout-tracking:synced-text',
} as const

export type DeviceAddress = (typeof DEVICE_ADDRESS)[keyof typeof DEVICE_ADDRESS]
