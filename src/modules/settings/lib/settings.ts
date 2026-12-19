import { isRecord } from '../../../domain/records.ts'
import { bandsProblem, DEFAULT_PROGRESSION, isRirSetting, NIVEIS } from '../../../domain/progression.ts'
import type { LoadBand, NivelId, Progression, RirTargets } from '../../../domain/progression.ts'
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
  readonly progression: Progression
}

export const REST_STEP = 15
export const REST_MIN = 15
export const REST_MAX = 600

const DEFAULT_REST: RestLengths = { main: 180, secondary: 120, isolation: 90, abs: 60 }

export const freshSettings = (): Settings => ({ rest: DEFAULT_REST, sound: true, automaticRest: true, progression: DEFAULT_PROGRESSION })

export const defaultRestLength = (role: Role): number => DEFAULT_REST[role]

export const isRestChanged = (settings: Settings, role: Role): boolean => settings.rest[role] !== DEFAULT_REST[role]

export type SettingsSectionId = 'rest' | 'progression'

export interface SettingsSection {
  readonly id: SettingsSectionId
  readonly differs: (settings: Settings) => boolean
}

const restSectionDiffers = (settings: Settings): boolean => !settings.automaticRest || !settings.sound || ROLES.some((role) => isRestChanged(settings, role))

const progressionSectionDiffers = (settings: Settings): boolean => JSON.stringify(settings.progression) !== JSON.stringify(DEFAULT_PROGRESSION)

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  { id: 'rest', differs: restSectionDiffers },
  { id: 'progression', differs: progressionSectionDiffers },
]

export const isSectionChanged = (settings: Settings, id: SettingsSectionId): boolean => SETTINGS_SECTIONS.some((section) => section.id === id && section.differs(settings))

export const offersResetAll = (settings: Settings, sections: readonly SettingsSection[]): boolean => sections.filter((section) => section.differs(settings)).length >= 2

const SETTINGS_VERSIONS = [1, 2, 3] as const

const AUTOMATIC_REST_SINCE = 2

export const PROGRESSION_SINCE = 3

export const SETTINGS_SCHEMA_VERSION = latestVersion(SETTINGS_VERSIONS)

const isRestLength = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v % REST_STEP === 0 && v >= REST_MIN && v <= REST_MAX

const parseRest = (raw: Record<string, unknown>): RestLengths | null =>
  ROLES.reduce<RestLengths | null>((lengths, role) => {
    const seconds = raw[role]
    return lengths && isRestLength(seconds) ? { ...lengths, [role]: seconds } : null
  }, DEFAULT_REST)

function parseBands(raw: unknown): readonly LoadBand[] | null {
  if (!Array.isArray(raw)) return null
  const bands = raw.map((band): LoadBand | null => (isRecord(band) && typeof band.from === 'number' && typeof band.step === 'number' ? { from: band.from, step: band.step } : null))
  const read = bands.filter((band) => band !== null)
  return read.length === bands.length && bandsProblem(read) === null ? read : null
}

const parseRir = (raw: unknown): RirTargets | null =>
  isRecord(raw)
    ? ROLES.reduce<RirTargets | null>((targets, role) => {
        const range = raw[role]
        const read = isRecord(range) && typeof range.min === 'number' && typeof range.max === 'number' ? { min: range.min, max: range.max } : null
        return targets && read && isRirSetting(read) ? { ...targets, [role]: read } : null
      }, DEFAULT_PROGRESSION.rir)
    : null

function parseProgression(raw: unknown): Progression | null {
  if (!isRecord(raw)) return null
  const bands = parseBands(raw.bands)
  const rir = parseRir(raw.rir)
  return bands && rir ? { bands, rir } : null
}

export function parseSettings(raw: unknown): StoredRead<Settings> {
  if (!isRecord(raw)) return refusedBy(STORED_RULES.notDocument)
  const version = acceptedVersion(raw, SETTINGS_VERSIONS)
  if (version === undefined) return refusedBy(STORED_RULES.unknownVersion)
  const { rest, sound } = raw
  if (!isRecord(rest) || typeof sound !== 'boolean') return refusedBy(STORED_RULES.shape)
  const automaticRest = version < AUTOMATIC_REST_SINCE ? true : raw.automaticRest
  if (typeof automaticRest !== 'boolean') return refusedBy(STORED_RULES.shape)
  const lengths = parseRest(rest)
  if (!lengths) return refusedBy(SETTINGS_RULES.restLength)
  const progression = version >= PROGRESSION_SINCE ? parseProgression(raw.progression) : DEFAULT_PROGRESSION
  return progression ? readOf({ rest: lengths, sound, automaticRest, progression }) : refusedBy(SETTINGS_RULES.progression)
}

export const settingsToDoc = ({ rest, sound, automaticRest, progression }: Settings): object => ({ rest, sound, automaticRest, progression })

export type SettingsChange =
  | { type: 'setRestLength'; role: Role; seconds: number }
  | { type: 'resetRestLength'; role: Role }
  | { type: 'setSound'; sound: boolean }
  | { type: 'setAutomaticRest'; on: boolean }
  | { type: 'setLoadBands'; bands: readonly LoadBand[] }
  | { type: 'setNivel'; nivel: NivelId }
  | { type: 'setRirTarget'; role: Role; min: number; max: number }
  | { type: 'resetSection'; section: SettingsSectionId }
  | { type: 'resetAll' }

const SETTINGS_RULES = {
  restLength: 'a rest is a multiple of 15 s from 15 s to 10 min',
  progression: 'load bands start at 0 kg, rise, number 1 to 6 and step 0,25 to 20 kg, and a RIR target is 0 to 3 with the minimum no higher than the maximum',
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

const withProgression = (settings: Settings, progression: Progression): SettingsChanged => withSettings(settings, { ...settings, progression })

function withSettings(settings: Settings, next: Settings): SettingsChanged {
  return settingsToText(settings) === settingsToText(next) ? { kind: 'unchanged' } : { kind: 'accepted', settings: next }
}

const settingsToText = (settings: Settings): string => JSON.stringify(settingsToDoc(settings))

function afterSectionReset(settings: Settings, section: SettingsSectionId): Settings {
  switch (section) {
    case 'rest':
      return { ...settings, rest: DEFAULT_REST, sound: true, automaticRest: true }
    case 'progression':
      return { ...settings, progression: DEFAULT_PROGRESSION }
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
    case 'setLoadBands':
      return bandsProblem(change.bands) === null ? withProgression(settings, { ...settings.progression, bands: change.bands }) : refused(SETTINGS_RULES.progression)
    case 'setNivel': {
      const nivel = NIVEIS.find((n) => n.id === change.nivel)
      return nivel ? withProgression(settings, { ...settings.progression, rir: nivel.rir }) : refused(SETTINGS_RULES.progression)
    }
    case 'setRirTarget':
      return isRirSetting(change) ? withProgression(settings, { ...settings.progression, rir: { ...settings.progression.rir, [change.role]: { min: change.min, max: change.max } } }) : refused(SETTINGS_RULES.progression)
    case 'resetSection':
      return withSettings(settings, afterSectionReset(settings, change.section))
    case 'resetAll':
      return withSettings(settings, freshSettings())
  }
}
