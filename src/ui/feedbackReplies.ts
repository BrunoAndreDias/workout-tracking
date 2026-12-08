import { isRecord } from '../domain/records.ts'

export interface FeedbackReply {
  readonly issueUrl: string | null
  readonly error: string | null
}

export function parseFeedbackReply(body: unknown): FeedbackReply | null {
  if (!isRecord(body)) return null
  const issueUrl = typeof body.issueUrl === 'string' && body.issueUrl !== '' ? body.issueUrl : null
  const error = typeof body.error === 'string' ? body.error : null
  return issueUrl === null && error === null ? null : { issueUrl, error }
}

export function parseFeedbackEnabled(body: unknown): boolean | null {
  return isRecord(body) && typeof body.enabled === 'boolean' ? body.enabled : null
}
