import { expect, test } from 'vitest'
import { isWorkerRequest, isWorkerResponse } from '../protocol.ts'

test('a worker request is a warm-up or a transcription with an id and audio', () => {
  expect(isWorkerRequest({ type: 'warmUp' })).toBe(true)
  expect(isWorkerRequest({ type: 'transcribe', id: 3, audio: new Float32Array(4) })).toBe(true)
})

test('a transcription request without audio samples or an id is refused', () => {
  expect(isWorkerRequest({ type: 'transcribe', id: 3, audio: [0, 1] })).toBe(false)
  expect(isWorkerRequest({ type: 'transcribe', audio: new Float32Array(4) })).toBe(false)
  expect(isWorkerRequest({ type: 'stop' })).toBe(false)
  expect(isWorkerRequest(null)).toBe(false)
  expect(isWorkerRequest('warmUp')).toBe(false)
})

test('a worker response is progress, ready, a result or an error', () => {
  expect(isWorkerResponse({ type: 'progress', loaded: 1, total: 2 })).toBe(true)
  expect(isWorkerResponse({ type: 'ready' })).toBe(true)
  expect(isWorkerResponse({ type: 'result', id: 0, text: 'dois ovos' })).toBe(true)
  expect(isWorkerResponse({ type: 'error', message: 'download failed' })).toBe(true)
  expect(isWorkerResponse({ type: 'error', id: 2, message: 'decode failed' })).toBe(true)
})

test('a worker response with a missing or mistyped field is refused', () => {
  expect(isWorkerResponse({ type: 'result', id: 0 })).toBe(false)
  expect(isWorkerResponse({ type: 'result', id: '0', text: 'dois ovos' })).toBe(false)
  expect(isWorkerResponse({ type: 'progress', loaded: 1 })).toBe(false)
  expect(isWorkerResponse({ type: 'error', id: 'x', message: 'failed' })).toBe(false)
  expect(isWorkerResponse({ type: 'error' })).toBe(false)
  expect(isWorkerResponse({ type: 'done' })).toBe(false)
  expect(isWorkerResponse(undefined)).toBe(false)
})
