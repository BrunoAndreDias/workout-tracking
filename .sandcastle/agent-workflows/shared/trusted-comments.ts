export const STATUS_MARKER = '<!-- factory:status -->'

const TRUSTED_ASSOCIATIONS: readonly string[] = ['OWNER', 'MEMBER', 'COLLABORATOR']

export const isCollaborator = (association: string): boolean => TRUSTED_ASSOCIATIONS.includes(association)

type Comment = { readonly authorAssociation: string; readonly body: string }

export const isTrustedComment = (comment: Comment): boolean => isCollaborator(comment.authorAssociation) && !comment.body.includes(STATUS_MARKER)

const isComment = (value: unknown): value is Comment =>
  value instanceof Object &&
  'authorAssociation' in value &&
  typeof value.authorAssociation === 'string' &&
  'body' in value &&
  typeof value.body === 'string'

const withTrustedComments = (issue: unknown): object => {
  if (!(issue instanceof Object) || !('comments' in issue) || !Array.isArray(issue.comments)) throw new Error('Each issue needs a comments array.')
  return { ...issue, comments: issue.comments.filter((c) => isComment(c) && isTrustedComment(c)) }
}

export const keepTrustedComments = (input: unknown): object => (Array.isArray(input) ? input.map(withTrustedComments) : withTrustedComments(input))
