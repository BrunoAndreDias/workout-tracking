import { fileURLToPath } from 'node:url'
import * as sandcastle from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import { claudeAgent, withFailureReason, writeJson } from '../shared/common.ts'
import { extractionPrompt } from '../shared/extraction-prompt.ts'
import { runWithExtraction } from '../shared/run-with-extraction.ts'
import { explorePlanSchema } from './plan-schema.ts'

const EXPLORE_PROMPT = fileURLToPath(new URL('./prompt.md', import.meta.url))

const result = await withFailureReason('The explore agent stopped', () =>
  runWithExtraction({
    name: 'explore',
    agent: claudeAgent(),
    sandbox: noSandbox(),
    logging: { type: 'stdout' },
    promptFile: EXPLORE_PROMPT,
    output: sandcastle.Output.object({ tag: 'plan', schema: explorePlanSchema }),
    extractionPrompt: extractionPrompt('plan', explorePlanSchema),
  }),
)

writeJson('plan.json', result.output)
