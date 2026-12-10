const NOT_BEHAVIOUR = [/\.test\.tsx?$/, /\/tests\//, /Fixtures?\.ts$/, /\.md$/]
const SEEN_BY_USER = [/^src\/ui\//, /^src\/design-system\//, /^src\/(App|main)\.tsx$/, /\.css$/]
const TRAILER = /^No-e2e: \S/m

const changesBehaviour = (file: string): boolean => file.startsWith('src/') && !NOT_BEHAVIOUR.some((pattern) => pattern.test(file))
const isSeenByUser = (file: string): boolean => SEEN_BY_USER.some((pattern) => pattern.test(file))
const isUnitTest = (file: string): boolean => file.startsWith('src/') && (/\.test\.tsx?$/.test(file) || /\/tests\//.test(file))
const isE2eCheck = (file: string): boolean => /^e2e\/[^/_][^/]*\.mjs$/.test(file)
const listed = (files: readonly string[]) => files.map((file) => `  ${file}`).join('\n')

export function missingE2eUpdate(changed: readonly string[], messages: string): string | null {
  if (changed.some(isE2eCheck) || TRAILER.test(messages)) return null
  const behaviour = changed.filter(changesBehaviour)
  const screens = behaviour.filter(isSeenByUser)
  if (screens.length > 0)
    return `This branch changes what the user sees but no browser check in e2e/:

${listed(screens)}

Update or add the e2e/*.mjs script that drives it. If nothing a user can see changed, add a trailer to a commit message on this branch saying why:

  No-e2e: <reason>`
  if (behaviour.length > 0 && !changed.some(isUnitTest))
    return `This branch changes app code but no test:

${listed(behaviour)}

Add or update the unit tests beside it, or an e2e/*.mjs script. If no behaviour changed (a pure rename), add a trailer to a commit message on this branch saying why:

  No-e2e: <reason>`
  return null
}
