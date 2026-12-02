import * as fs from 'node:fs'
import { fileURLToPath } from 'node:url'

export const HUNTERS = ['workarounds', 'patterns'] as const

export type Hunter = (typeof HUNTERS)[number]

export const isHunter = (name: string): name is Hunter => HUNTERS.some((hunter) => hunter === name)

export const huntPromptFiles = (hunter: Hunter): readonly string[] =>
  [`./${hunter}.md`, './steps.md'].map((file) => fileURLToPath(new URL(file, import.meta.url)))

export const huntPrompt = (hunter: Hunter): string =>
  huntPromptFiles(hunter)
    .map((file) => fs.readFileSync(file, 'utf8').trimEnd())
    .join('\n\n')
