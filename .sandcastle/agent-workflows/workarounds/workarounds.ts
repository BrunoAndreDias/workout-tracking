import { fileURLToPath } from 'node:url'
import * as sandcastle from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import { claudeAgent, withFailureReason, writeJson } from '../shared/common.ts'
import { extractionPrompt } from '../shared/extraction-prompt.ts'
import { runWithExtraction } from '../shared/run-with-extraction.ts'
import { workaroundsPlanSchema } from './plan-schema.ts'

const WORKAROUNDS_PROMPT = fileURLToPath(new URL('./prompt.md', import.meta.url))

const SUBAGENT_BUDGET = {
  CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS: '4',
  CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH: '1',
}

const result = await withFailureReason('The workaround hunter stopped', () =>
  runWithExtraction({
    name: 'workarounds',
    agent: claudeAgent('high', SUBAGENT_BUDGET),
    sandbox: noSandbox(),
    logging: { type: 'stdout' },
    promptFile: WORKAROUNDS_PROMPT,
    output: sandcastle.Output.object({ tag: 'plan', schema: workaroundsPlanSchema }),
    extractionPrompt: extractionPrompt('plan', workaroundsPlanSchema),
  }),
)

writeJson('plan.json', result.output)
