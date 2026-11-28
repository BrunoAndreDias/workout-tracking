import { z } from 'zod'

const plannedIssueSchema = z.object({ number: z.number().int().positive(), title: z.string(), branch: z.string().min(1) })

const planSchema = z.object({ issues: z.array(plannedIssueSchema) })

export type PlannedIssue = z.infer<typeof plannedIssueSchema>

export function parsePlan(stdout: string, openIssues: ReadonlySet<number>): PlannedIssue[] {
  const last = [...stdout.matchAll(/<plan>([\s\S]*?)<\/plan>/g)].at(-1)
  if (!last) throw new Error(`The planner did not produce a <plan> tag.\n\n${stdout}`)
  const { issues } = planSchema.parse(JSON.parse(last[1]))
  return issues.filter((issue) => openIssues.has(issue.number))
}
