import { run } from '@ai-hero/sandcastle'
import type { RunOptions, RunResult } from '@ai-hero/sandcastle'

export type Retry = { readonly problems: string[]; readonly retry: number; readonly maxRetries: number }

export async function retryUntilValid({ check, retry, maxRetries = 2 }: { check: () => string[]; retry: (attempt: Retry) => Promise<void>; maxRetries?: number }): Promise<string[]> {
  let problems = check()
  for (let attempt = 1; problems.length > 0 && attempt <= maxRetries; attempt++) {
    await retry({ problems, retry: attempt, maxRetries })
    problems = check()
  }
  return problems
}

export type ResumeUntilValidOptions = Omit<RunOptions, 'output' | 'prompt' | 'promptFile' | 'promptArgs' | 'resumeSession'> & {
  readonly produced: RunResult
  readonly check: () => string[]
  readonly feedback: (attempt: Retry) => string
  readonly maxRetries?: number
}

export async function resumeUntilValid({ produced, check, feedback, maxRetries, ...rest }: ResumeUntilValidOptions): Promise<string[]> {
  let sessionId = produced.iterations.at(-1)?.sessionId
  return retryUntilValid({
    check,
    maxRetries,
    retry: async (attempt) => {
      if (!sessionId) throw new Error('Cannot send the check back to the agent: its run had no session id to resume.')
      const resumed = await run({ ...rest, name: rest.name ? `${rest.name} (retry ${attempt.retry})` : undefined, prompt: feedback(attempt), resumeSession: sessionId })
      sessionId = resumed.iterations.at(-1)?.sessionId ?? sessionId
    },
  })
}
