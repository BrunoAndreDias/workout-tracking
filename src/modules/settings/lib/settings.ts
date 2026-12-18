import { isRecord } from '../../../domain/records.ts'
import { acceptedVersion, latestVersion } from '../../../domain/schemaVersions.ts'
import { readOf, refusedBy, STORED_RULES } from '../../../domain/storedRead.ts'
import type { StoredRead } from '../../../domain/storedRead.ts'
import { ROLES } from '../../../domain/workouts.ts'
import type { Role } from '../../../domain/workouts.ts'

export type RestLengths = { readonly [R in Role]: number }

export interface Settings {
  readonly rest: RestLengths
  readonly sound: boolean
  readonly automaticRest: boolean
}

export const REST_STEP = 15
export const REST_MIN = 15
export const REST_MAX = 600

const DEFAULT_REST: RestLengths = { main: 180, secondary: 120, isolation: 90, abs: 60 }

export const freshSettings = (): Settings => ({ rest: DEFAULT_REST, sound: true, automaticRest: true })

export const defaultRestLength = (role: Role): number => DEFAULT_REST[role]

export const isRestChanged = (settings: Settings, role: Role): boolean => settings.rest[role] !== DEFAULT_REST[role]

export type SettingsSectionId = 'rest'

export interface SettingsSection {
  readonly id: SettingsSectionId
  readonly differs: (settings: Settings) => boolean
}

const restSectionDiffers = (settings: Settings): boolean => !settings.automaticRest || !settings.sound || ROLES.some((role) => isRestChanged(settings, role))

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [{ id: 'rest', differs: restSectionDiffers }]

export const isSectionChanged = (settings: Settings, id: SettingsSectionId): boolean => SETTINGS_SECTIONS.some((section) => section.id === id && section.differs(settings))

export const offersResetAll = (settings: Settings, sections: readonly SettingsSection[]): boolean => sections.filter((section) => section.differs(settings)).length >= 2

const SETTINGS_VERSIONS = [1, 2] as const

export const SETTINGS_SCHEMA_VERSION = latestVersion(SETTINGS_VERSIONS)

const isRestLength = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v % REST_STEP === 0 && v >= REST_MIN && v <= REST_MAX

const parseRest = (raw: Record<string, unknown>): RestLengths | null =>
  ROLES.reduce<RestLengths | null>((lengths, role) => {
    const seconds = raw[role]
    return lengths && isRestLength(seconds) ? { ...lengths, [role]: seconds } : null
  }, DEFAULT_REST)

export function parseSettings(raw: unknown): StoredRead<Settings> {
  if (!isRecord(raw)) return refusedBy(STORED_RULES.notDocument)
  if (acceptedVersion(raw, SETTINGS_VERSIONS) === undefined) return refusedBy(STORED_RULES.unknownVersion)
  const { rest, sound } = raw
  if (!isRecord(rest) || typeof sound !== 'boolean') return refusedBy(STORED_RULES.shape)
  const automaticRest = raw.version === 1 ? true : raw.automaticRest
  if (typeof automaticRest !== 'boolean') return refusedBy(STORED_RULES.shape)
  const lengths = parseRest(rest)
  return lengths ? readOf({ rest: lengths, sound, automaticRest }) : refusedBy(SETTINGS_RULES.restLength)
}

export const settingsToDoc = ({ rest, sound, automaticRest }: Settings): object => ({ rest, sound, automaticRest })

export type SettingsChange =
  | { type: 'setRestLength'; role: Role; seconds: number }
  | { type: 'resetRestLength'; role: Role }
  | { type: 'setSound'; sound: boolean }
  | { type: 'setAutomaticRest'; on: boolean }
  | { type: 'resetSection'; section: SettingsSectionId }
  | { type: 'resetAll' }

const SETTINGS_RULES = {
  restLength: 'a rest is a multiple of 15 s from 15 s to 10 min',
} as const

type SettingsRule = (typeof SETTINGS_RULES)[keyof typeof SETTINGS_RULES]

type SettingsChanged =
  | { readonly kind: 'accepted'; readonly settings: Settings }
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'refused'; readonly reason: { readonly change: SettingsChange['type']; readonly rule: SettingsRule } }

function withRest(settings: Settings, role: Role, seconds: number): SettingsChanged {
  if (settings.rest[role] === seconds) return { kind: 'unchanged' }
  return { kind: 'accepted', settings: { ...settings, rest: { ...settings.rest, [role]: seconds } } }
}

function withSettings(settings: Settings, next: Settings): SettingsChanged {
  return settingsToText(settings) === settingsToText(next) ? { kind: 'unchanged' } : { kind: 'accepted', settings: next }
}

const settingsToText = (settings: Settings): string => JSON.stringify(settingsToDoc(settings))

function afterSectionReset(settings: Settings, section: SettingsSectionId): Settings {
  switch (section) {
    case 'rest':
      return { ...settings, rest: DEFAULT_REST, sound: true, automaticRest: true }
  }
}

export function changeSettings(settings: Settings, change: SettingsChange): SettingsChanged {
  const refused = (rule: SettingsRule): SettingsChanged => ({ kind: 'refused', reason: { change: change.type, rule } })
  switch (change.type) {
    case 'setRestLength':
      return isRestLength(change.seconds) ? withRest(settings, change.role, change.seconds) : refused(SETTINGS_RULES.restLength)
    case 'resetRestLength':
      return withRest(settings, change.role, DEFAULT_REST[change.role])
    case 'setSound':
      return settings.sound === change.sound ? { kind: 'unchanged' } : { kind: 'accepted', settings: { ...settings, sound: change.sound } }
    case 'setAutomaticRest':
      return settings.automaticRest === change.on ? { kind: 'unchanged' } : { kind: 'accepted', settings: { ...settings, automaticRest: change.on } }
    case 'resetSection':
      return withSettings(settings, afterSectionReset(settings, change.section))
    case 'resetAll':
      return withSettings(settings, freshSettings())
  }
}
