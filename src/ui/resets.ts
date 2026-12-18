import type { SettingsSectionId } from '../modules/settings/settings.ts'

const SECTION_NAME: Readonly<Record<SettingsSectionId, string>> = { rest: 'Descanso entre séries' }

const SECTION_RESETS: Readonly<Record<SettingsSectionId, string>> = {
  rest: 'Descanso automático ligado, Principal 3:00, Secundário 2:00, Isolamento 1:30, Abs 1:00 e Som ligado',
}

export const resetSectionQuestion = (section: SettingsSectionId): string => `Repor "${SECTION_NAME[section]}"? Voltas a ter ${SECTION_RESETS[section]}.`

export const resetAllQuestion = 'Repor todas as definições? Voltam ao que estava quando instalaste a app.'
