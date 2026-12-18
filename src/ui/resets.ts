import type { SettingsSectionId } from '../modules/settings/settings.ts'

const SECTION_NAME: Readonly<Record<SettingsSectionId, string>> = { rest: 'Descanso entre séries', progression: 'Progressão' }

const SECTION_RESETS: Readonly<Record<SettingsSectionId, string>> = {
  rest: 'Descanso automático ligado, Principal 3:00, Secundário 2:00, Isolamento 1:30, Abs 1:00 e Som ligado',
  progression: 'passo de carga de 1 kg abaixo de 25 kg e de 2,5 kg a partir daí, e o Nível Intermédio',
}

export const resetSectionQuestion = (section: SettingsSectionId): string => `Repor "${SECTION_NAME[section]}"? Voltas a ter ${SECTION_RESETS[section]}.`

export const resetAllQuestion = 'Repor todas as definições? Voltam ao que estava quando instalaste a app.'
