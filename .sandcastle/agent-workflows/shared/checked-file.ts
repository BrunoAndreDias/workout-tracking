import { fail, withFailureReason } from './common.ts'
import { resumeUntilValid } from './resume-until-valid.ts'
import type { ResumeUntilValidOptions, Retry } from './resume-until-valid.ts'

export type CheckedFile = {
  readonly path: string
  readonly noun: string
  readonly format: string
}

const bullets = (problems: string[]) => problems.map((problem) => `- ${problem}`)

export const checkFeedback = ({ path, noun, format }: CheckedFile, { problems, retry, maxRetries }: Retry): string =>
  [
    `## The ${noun} failed its check (retry ${retry} of ${maxRetries})`,
    '',
    `\`${path}\` must follow ${format}. The check found:`,
    '',
    ...bullets(problems),
    '',
    `Rewrite \`${path}\` so every problem is gone, keeping what is right. Change no code and make no commit: only the ${noun}.`,
  ].join('\n')

export const stillFailing = ({ path }: CheckedFile, problems: string[], maxRetries: number): string =>
  [`${path} still fails its check after ${maxRetries} ${maxRetries === 1 ? 'retry' : 'retries'}:`, '', ...bullets(problems)].join('\n')

export type ResumeUntilFileValidOptions = Omit<ResumeUntilValidOptions, 'feedback' | 'maxRetries'> & {
  readonly file: CheckedFile
  readonly stopped: string
  readonly maxRetries: number
}

export async function resumeUntilFileValid({ file, stopped, maxRetries, ...rest }: ResumeUntilFileValidOptions): Promise<void> {
  const problems = await withFailureReason(stopped, () => resumeUntilValid({ ...rest, maxRetries, feedback: (attempt) => checkFeedback(file, attempt) }))
  if (problems.length > 0) fail(stillFailing(file, problems, maxRetries))
}
