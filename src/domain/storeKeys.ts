export const STORE_KEY = {
  exercises: 'workout-tracking:exercises',
  workoutPlans: 'workout-tracking:workout-plans',
  workoutSessions: 'workout-tracking:workout-sessions',
  equipment: 'workout-tracking:equipment',
} as const

export type StoreKey = (typeof STORE_KEY)[keyof typeof STORE_KEY]

export const STORE_KEYS: readonly StoreKey[] = Object.values(STORE_KEY)

export const isStoreKey = (key: string): key is StoreKey => (STORE_KEYS as readonly string[]).includes(key)

export const DEVICE_KEY = {
  theme: 'workout-tracking:theme',
  sync: 'workout-tracking:sync',
  syncedText: 'workout-tracking:synced-text',
} as const

export type DeviceKey = (typeof DEVICE_KEY)[keyof typeof DEVICE_KEY]
