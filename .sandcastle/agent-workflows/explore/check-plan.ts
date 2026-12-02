import * as fs from 'node:fs'
import { z } from 'zod'
import { fail, required } from '../shared/common.ts'
import { checkExplorePlan } from './plan-schema.ts'

const file = process.argv[2] ?? fail('Name the plan file: node check-plan.ts <plan.json>')
const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
if (!text.trim()) fail('The explore run returned no plan.')
const batch = z.array(z.number()).parse(JSON.parse(required('BATCH')))
const check = checkExplorePlan(text, batch)
if (!check.ok) fail(['The explore plan was refused whole, so nothing was written:', '', ...check.problems.map((problem) => `- ${problem}`)].join('\n'))
