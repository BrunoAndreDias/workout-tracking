import { isExerciseId, isWorkoutSessionId } from '../../../domain/ids.ts'
import { isRecord } from '../../../domain/records.ts'
import { DEVICE_ADDRESS } from '../../storage/addresses.ts'
import type { BrowserStorage } from '../../storage/storageText.ts'
import type { SaveReport } from '../../storage/warning.ts'
import { NEWER, openDeviceRecord } from '../../sync/deviceRecord.ts'
import type { Rest } from './after.ts'
import { restView } from './view.ts'

export const REST_RECORD_VERSION = 1

export interface RestRecord {
  readonly restore: (now: number) => Rest | null
  readonly save: (rest: Rest | null) => void
}

const isInstant = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

const isLength = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0

function parseRest(raw: unknown): Rest | null | undefined {
  if (raw === null) return null
  if (!isRecord(raw)) return undefined
  const { sessionId, exerciseId, setIndex, startedAt, endsAt, total } = raw
  if (!isWorkoutSessionId(sessionId) || !isExerciseId(exerciseId) || !Number.isSafeInteger(setIndex) || typeof setIndex !== 'number' || setIndex < 0) return undefined
  if (!isInstant(startedAt) || !isInstant(endsAt) || !isLength(total)) return undefined
  return { sessionId, exerciseId, setIndex, startedAt, endsAt, total }
}

function parseRecord(raw: unknown): { rest: Rest | null } | typeof NEWER | null {
  if (!isRecord(raw) || typeof raw.version !== 'number') return null
  if (raw.version > REST_RECORD_VERSION) return NEWER
  if (raw.version !== REST_RECORD_VERSION) return null
  const rest = parseRest(raw.rest)
  return rest === undefined ? null : { rest }
}

export function openRestRecord(warning: SaveReport, storage: BrowserStorage): RestRecord {
  const record = openDeviceRecord(warning, storage, DEVICE_ADDRESS.rest, parseRecord, ({ rest }) => JSON.stringify({ version: REST_RECORD_VERSION, rest }))
  let saved = record.value?.rest ?? null
  return {
    restore: (now) => (saved && restView(saved, now).phase !== 'gone' ? saved : null),
    save(rest) {
      if (rest === saved) return
      saved = rest
      record.save({ rest })
    },
  }
}
