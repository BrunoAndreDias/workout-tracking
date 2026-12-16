export const STORE_ADDRESS = {
  exercises: 'workout-tracking:exercises',
  workoutPlans: 'workout-tracking:workout-plans',
  workoutSessions: 'workout-tracking:workout-sessions',
  equipment: 'workout-tracking:equipment',
  settings: 'workout-tracking:settings',
} as const

export type StoreAddress = (typeof STORE_ADDRESS)[keyof typeof STORE_ADDRESS]

export const STORE_ADDRESSES: readonly StoreAddress[] = Object.values(STORE_ADDRESS)

export const isStoreAddress = (address: string): address is StoreAddress => STORE_ADDRESSES.some((known) => known === address)

export const DEVICE_ADDRESS = {
  theme: 'workout-tracking:theme',
  sync: 'workout-tracking:sync',
  syncedText: 'workout-tracking:synced-text',
  rest: 'workout-tracking:rest',
  sidebar: 'workout-tracking:sidebar',
} as const

export type DeviceAddress = (typeof DEVICE_ADDRESS)[keyof typeof DEVICE_ADDRESS]
