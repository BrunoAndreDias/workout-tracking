import { quoted } from './format.ts'

export const NO_SERVER = 'Sem ligação ao servidor.'
export const NOTHING_TO_EXPORT = 'O servidor não respondeu: não há dados para exportar.'
export const EXPORT_DATA = 'Exportar dados'
export const ALREADY_ADDED = 'Já adicionado'
export const YOURS = 'Os teus'
export const CREATED_BY_YOU = 'Criado por ti'
export const SESSIONS_STAY = 'Os treinos registados ficam.'
export const nothingFound = (query: string) => `Nada encontrado para ${quoted(query)}.`
export const CARDIO = 'Cardio'
export const CARDIO_MINUTES = 'Minutos de cardio'
export const EXERCISE = 'Exercício'
