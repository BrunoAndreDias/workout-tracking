import { z } from 'zod'

export const VERDICTS = ['easy-call', 'needs-a-human', 'blocked'] as const

export const explorePlanSchema = z
  .strictObject({
    issues: z
      .array(
        z.strictObject({
          number: z.number().int().positive().describe('The issue this entry is for.'),
          tag: z.enum(VERDICTS).describe('The call. A duplicate takes the tag of the issue it duplicates.'),
          duplicate_of: z
            .number()
            .int()
            .positive()
            .optional()
            .describe('Only on a duplicate: the oldest issue in the batch it duplicates. That issue survives. Leave it out when this issue survives.'),
          comment: z.string().trim().min(1).describe('The Markdown comment to post on the issue, as it is, in English.'),
        }),
      )
      .describe('One entry per issue in the batch. Every issue exactly once.'),
  })
  .describe('The explore plan.')

export type ExplorePlan = z.infer<typeof explorePlanSchema>

export type ExplorePlanCheck = { readonly ok: true; readonly plan: ExplorePlan } | { readonly ok: false; readonly problems: string[] }

const sorted = (numbers: readonly number[]) => [...numbers].sort((a, b) => a - b).join(',')

export const checkExplorePlan = (text: string, batch: readonly number[]): ExplorePlanCheck => {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (error) {
    return { ok: false, problems: [`The plan is not JSON: ${error instanceof Error ? error.message : String(error)}`] }
  }
  const parsed = explorePlanSchema.safeParse(json)
  if (!parsed.success) return { ok: false, problems: parsed.error.issues.map((issue) => `${issue.path.join('.') || 'plan'}: ${issue.message}`) }
  const { issues } = parsed.data
  const problems: string[] = []
  if (sorted(issues.map((issue) => issue.number)) !== sorted(batch)) problems.push(`The plan needs exactly one entry for each of [${batch.join(',')}].`)
  const survivors = new Set(issues.filter((issue) => issue.duplicate_of === undefined).map((issue) => issue.number))
  for (const issue of issues) {
    if (issue.duplicate_of !== undefined && !survivors.has(issue.duplicate_of)) problems.push(`#${issue.number} is a duplicate of #${issue.duplicate_of}, which is not a surviving issue in this batch.`)
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, plan: parsed.data }
}
