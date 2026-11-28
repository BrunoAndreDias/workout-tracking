import { run } from '@ai-hero/sandcastle'
import type { OutputObjectDefinition, RunOptions, RunResult } from '@ai-hero/sandcastle'

export type RunWithExtractionOptions<T> = Omit<RunOptions, 'output' | 'promptArgs'> & {
  readonly output: OutputObjectDefinition<T>
  readonly extractionPrompt: string
  readonly promptArgs?: RunOptions['promptArgs']
  readonly maxRetries?: number
}

export async function runWithExtraction<T>(options: RunWithExtractionOptions<T>): Promise<RunResult & { output: T }> {
  const { output, extractionPrompt, maxRetries = 2, promptArgs, ...rest } = options
  if (!rest.agent.sessionStorage) throw new Error('runWithExtraction needs an agent that can resume its session, such as claudeCode.')

  const produce = await run({ ...rest, promptArgs })
  const sessionId = produce.iterations.at(-1)?.sessionId
  if (!sessionId) throw new Error('Cannot extract structured output because the produce run had no session id.')

  const extraction = await run({
    ...rest,
    name: rest.name ? `${rest.name} (extract)` : undefined,
    promptFile: undefined,
    prompt: extractionPrompt,
    resumeSession: sessionId,
    output: { ...output, maxRetries },
  })

  return { ...produce, output: extraction.output }
}
