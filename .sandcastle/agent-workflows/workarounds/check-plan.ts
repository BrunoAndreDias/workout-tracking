import * as fs from 'node:fs'
import { fail, writeJson } from '../shared/common.ts'
import { checkPlan } from './plan-schema.ts'

const file = process.argv[2] ?? fail('Name the plan file: node check-plan.ts <plan.json>')
const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : fail('The hunt job handed over no plan.')
const check = checkPlan(text)
const plan = check.ok
  ? check.plan
  : fail(['The workaround plan was refused whole, so nothing was filed:', '', ...check.problems.map((problem) => `- ${problem}`)].join('\n'))

writeJson('checked-plan.json', plan)
