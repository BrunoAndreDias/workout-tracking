export type Answer<T> =
  | { readonly kind: 'ok'; readonly status: number; readonly body: T }
  | { readonly kind: 'conflict' | 'refused' | 'offline'; readonly status: number; readonly body: T | null }
  | { readonly kind: 'offline'; readonly status: 'unreachable' | 'timeout'; readonly body: null }

const isTimeout = (error: unknown): boolean => error instanceof DOMException && error.name === 'TimeoutError'

export async function requestJson<T>(request: typeof fetch, url: string, init: RequestInit, check: (body: unknown) => T | null, timeoutMs: number): Promise<Answer<T>> {
  let res: Response
  try {
    res = await request(url, { ...init, signal: AbortSignal.timeout(timeoutMs) })
  } catch (error) {
    return { kind: 'offline', status: isTimeout(error) ? 'timeout' : 'unreachable', body: null }
  }
  let json: unknown = null
  try {
    json = await res.json()
  } catch (error) {
    if (res.ok && isTimeout(error)) return { kind: 'offline', status: 'timeout', body: null }
    json = null
  }
  const body = json === null ? null : check(json)
  const { status } = res
  if (status === 409) return { kind: 'conflict', status, body }
  if (status >= 400 && status < 500) return { kind: 'refused', status, body }
  return res.ok && body !== null ? { kind: 'ok', status, body } : { kind: 'offline', status, body }
}
