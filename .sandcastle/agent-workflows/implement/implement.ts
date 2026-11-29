import { required } from '../shared/common.ts'
import { actionsImplementArgs, IMPLEMENT_PROMPT } from './prompt-args.ts'
import { runImplementer } from './run-implementer.ts'

await runImplementer({ name: 'implement', prompt: { promptFile: IMPLEMENT_PROMPT }, promptArgs: actionsImplementArgs(required('BRANCH')), diffBase: 'main' })
