export interface TestServerOptions {
  cwd: string
  port: string | number | null
  mode: 'vite' | 'serve'
  dir: string | null
  detach: boolean
  fakeGh: boolean
  timeoutMs: number
}

export interface TestServer {
  url: string
  env: NodeJS.ProcessEnv & { WORKOUT_TEST: '1'; WORKOUT_DB: string; WORKOUT_FAKE_GH?: string }
  pid: number
  stop: () => void
}

export function prebundleTestDeps(cwd: string): void

export const START_TIMEOUT_MS: number

export function startTestServer(options: TestServerOptions): Promise<TestServer>

export const FAKE_ISSUE_URL: string
