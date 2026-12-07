export interface TestServerOptions {
  cwd?: string
  port?: string | number
  mode?: 'vite' | 'serve'
  dir?: string
  detach?: boolean
  timeoutMs?: number
}

export interface TestServer {
  url: string
  env: NodeJS.ProcessEnv & { WORKOUT_TEST: '1'; WORKOUT_DB: string }
  pid: number
  stop: () => void
}

export function prebundleTestDeps(cwd: string): void

export function startTestServer(options?: TestServerOptions): Promise<TestServer>
