import * as fs from 'node:fs'

export const EVIDENCE_DIR = '/tmp/evidence'

export const LOCAL_EVIDENCE_DIR = 'e2e/shots/evidence'

export const NO_SCREENSHOTS = '> ⚠️ No screenshots: this change touches `src/ui/` or `src/styles/`, and the implementer saved none. The reviewer takes them.'

const SHOWS_IN_UI = /^src\/(ui|styles)\//

export const missingScreenshots = (changedFiles: string[], evidence: string[]): boolean =>
  changedFiles.some((file) => SHOWS_IN_UI.test(file)) && !evidence.some((file) => file.toLowerCase().endsWith('.png'))

export const withScreenshotWarning = (body: string): string => (body.startsWith(NO_SCREENSHOTS) ? body : `${NO_SCREENSHOTS}\n\n${body}`)

export const evidenceFiles = (dir = EVIDENCE_DIR): string[] => (fs.existsSync(dir) ? fs.readdirSync(dir) : [])
