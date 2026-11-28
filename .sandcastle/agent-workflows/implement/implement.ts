import * as sandcastle from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import { claudeAgent, required, withFailureReason } from '../shared/common.ts'
import { actionsImplementArgs, IMPLEMENT_PROMPT } from './prompt-args.ts'

const branch = required('BRANCH')

await withFailureReason('The implementer agent stopped', () =>
  sandcastle.run({
    name: 'implement',
    agent: claudeAgent(),
    sandbox: noSandbox(),
    logging: { type: 'stdout' },
    promptFile: IMPLEMENT_PROMPT,
    promptArgs: actionsImplementArgs(branch),
  }),
)
