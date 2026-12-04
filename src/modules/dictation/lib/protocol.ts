import { isRecord } from '../../../domain/records.ts'

export type WorkerRequest =
  | { type: 'warmUp' }
  | { type: 'transcribe'; id: number; audio: Float32Array }

export type WorkerResponse =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'ready' }
  | { type: 'result'; id: number; text: string }
  | { type: 'error'; id?: number; message: string }

const isId = (v: unknown): v is number => Number.isInteger(v)

export function isWorkerRequest(v: unknown): v is WorkerRequest {
  if (!isRecord(v)) return false
  if (v.type === 'warmUp') return true
  return v.type === 'transcribe' && isId(v.id) && v.audio instanceof Float32Array
}

export function isWorkerResponse(v: unknown): v is WorkerResponse {
  if (!isRecord(v)) return false
  if (v.type === 'progress') return typeof v.loaded === 'number' && typeof v.total === 'number'
  if (v.type === 'ready') return true
  if (v.type === 'result') return isId(v.id) && typeof v.text === 'string'
  return v.type === 'error' && (v.id === undefined || isId(v.id)) && typeof v.message === 'string'
}
