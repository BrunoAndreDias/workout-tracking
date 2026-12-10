const NOT_BEHAVIOUR = [/\.test\.tsx?$/, /\/tests\//, /Fixtures?\.ts$/, /\.md$/]
const TRAILER = /^No-e2e: \S/m

const changesBehaviour = (file: string): boolean => file.startsWith('src/') && !NOT_BEHAVIOUR.some((pattern) => pattern.test(file))

export function missingE2eUpdate(changed: readonly string[], messages: string): string | null {
  const behaviour = changed.filter(changesBehaviour)
  if (behaviour.length === 0 || changed.some((file) => /^e2e\/[^/_][^/]*\.mjs$/.test(file)) || TRAILER.test(messages)) return null
  return `This branch changes app code but no browser check in e2e/:

${behaviour.map((file) => `  ${file}`).join('\n')}

Update or add the e2e/*.mjs script that drives the changed behaviour. If nothing a user can see changed (a pure refactor), add a trailer to a commit message on this branch saying why:

  No-e2e: <reason>`
}
