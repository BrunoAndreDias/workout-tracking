import type { ContextThread, RequestedChanges, SelectedThread, ThreadComment } from './select-feedback.ts'

const quote = (text: string): string =>
  text
    .trim()
    .split('\n')
    .map((line) => `> ${line}`.trimEnd())
    .join('\n')

const comment = (c: ThreadComment, mark: boolean): string => `${mark && c.inReview ? '**To act on.** ' : ''}${c.author}, ${c.createdAt}:\n\n${quote(c.body)}`

const where = (t: SelectedThread | ContextThread): string => `\`${t.path}${t.line ? `:${t.line}` : ''}\`${t.outdated ? ' (outdated: the line has changed since)' : ''}`

const threadBlock = (t: SelectedThread | ContextThread, mark: boolean, status = ''): string =>
  [`### Thread \`${t.id}\` on ${where(t)}${status}`, ...t.comments.map((c) => comment(c, mark))].join('\n\n')

export const feedbackMarkdown = ({ review, threads }: RequestedChanges): string =>
  [
    `# The "Request changes" review to act on`,
    `By ${review.author}, ${review.submittedAt}${review.url ? `: ${review.url}` : ''}.`,
    '## Its body',
    review.body ? quote(review.body) : '_Empty._',
    '## Its unresolved threads',
    threads.length ? 'Act on the comments marked **To act on.** The others in a thread are its history.' : '_None. Act on the body._',
    ...threads.map((t) => threadBlock(t, true)),
  ].join('\n\n') + '\n'

export const contextMarkdown = ({ context }: RequestedChanges): string =>
  [
    '# The rest of the pull request: context only, change nothing for it',
    '## Reviews and comments',
    ...(context.entries.length ? context.entries.map((e) => `### ${e.author} (${e.kind}), ${e.at}\n\n${quote(e.body)}`) : ['_None._']),
    '## Other threads',
    ...(context.threads.length ? context.threads.map((t) => threadBlock(t, false, t.resolved ? ', resolved' : ', unresolved')) : ['_None._']),
  ].join('\n\n') + '\n'
