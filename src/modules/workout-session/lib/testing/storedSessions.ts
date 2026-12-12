import { WORKOUT_SESSIONS_SCHEMA_VERSION } from '../document.ts'

export const storedSessions = (sessions: readonly unknown[]) => ({ version: WORKOUT_SESSIONS_SCHEMA_VERSION, sessions })
