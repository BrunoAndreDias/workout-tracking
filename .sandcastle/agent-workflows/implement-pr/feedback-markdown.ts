import type { ContextThread, OpenComments, SelectedThread, ThreadComment } from './select-feedback.ts'

const quote = (text: string): string =>
  text
    .trim()
    .split('\n')
    .map((line) => `> ${line}`.trimEnd())
    .join('\n')

const comment = (c: ThreadComment, mark: boolean): string => `${mark && c.toActOn ? '**To act on.** ' : ''}${c.author}, ${c.createdAt}:\n\n${quote(c.body)}`

const where = (t: SelectedThread | ContextThread): string => `\`${t.path}${t.line ? `:${t.line}` : ''}\`${t.outdated ? ' (outdated: the line has changed since)' : ''}`

const threadBlock = (t: SelectedThread | ContextThread, mark: boolean, status = ''): string =>
  [`### Thread \`${t.id}\` on ${where(t)}${status}`, ...t.comments.map((c) => comment(c, mark))].join('\n\n')

export const feedbackMarkdown = ({ request, threads }: OpenComments): string =>
  [
    '# The open comments to act on',
    '## The owner asked',
    request ? `By ${request.author}, ${request.at}${request.url ? `: ${request.url}` : ''}.\n\n${quote(request.body)}` : '_By label: act on the open threads._',
    '## The open threads',
    'Act on the comments marked **To act on.** The others in a thread are its history.',
    ...threads.map((t) => threadBlock(t, true)),
  ].join('\n\n') + '\n'

export const contextMarkdown = ({ context }: OpenComments): string =>
  [
    '# The rest of the pull request: context only, change nothing for it',
    '## Reviews and comments',
    ...(context.entries.length ? context.entries.map((e) => `### ${e.author} (${e.kind}), ${e.at}\n\n${quote(e.body)}`) : ['_None._']),
    '## Other threads',
    ...(context.threads.length ? context.threads.map((t) => threadBlock(t, false, t.status === 'resolved' ? ', resolved' : ', answered, waiting on the owner')) : ['_None._']),
  ].join('\n\n') + '\n'
