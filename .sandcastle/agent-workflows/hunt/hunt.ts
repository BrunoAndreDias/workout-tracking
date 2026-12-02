import * as sandcastle from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import { claudeAgent, fail, withFailureReason, writeJson } from '../shared/common.ts'
import { extractionPrompt } from '../shared/extraction-prompt.ts'
import { runWithExtraction } from '../shared/run-with-extraction.ts'
import { HUNTERS, huntPrompt, isHunter } from './hunters.ts'
import { huntPlanSchema } from './plan-schema.ts'

const name = process.argv[2] ?? ''
const hunter = isHunter(name) ? name : fail(`Name the hunter: node hunt.ts <${HUNTERS.join('|')}>, not "${name}".`)

const result = await withFailureReason(`The ${hunter} hunter stopped`, () =>
  runWithExtraction({
    name: hunter,
    agent: claudeAgent(),
    sandbox: noSandbox(),
    logging: { type: 'stdout' },
    prompt: huntPrompt(hunter),
    output: sandcastle.Output.object({ tag: 'plan', schema: huntPlanSchema }),
    extractionPrompt: extractionPrompt('plan', huntPlanSchema),
  }),
)

writeJson('plan.json', result.output)
