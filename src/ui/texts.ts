export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
export const quoted = (name: string) => `“${name}”`
export const midSentence = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

export const NO_SERVER = 'Sem ligação ao servidor.'
export const SERVER_DOWN = 'O servidor não respondeu'
export const NOTHING_TO_EXPORT = `${SERVER_DOWN}: não há dados para exportar.`
export const SERVER_ERROR = 'O servidor respondeu com um erro'
export const NOTHING_TO_EXPORT_AFTER_ERROR = `${SERVER_ERROR}: não há dados para exportar.`
export const EXPORT_DATA = 'Exportar dados'
export const ALREADY_ADDED = 'Já adicionado'
export const YOURS = 'Os teus'
export const CREATED_BY_YOU = 'Criado por ti'
export const SESSIONS_STAY = 'Os treinos registados ficam.'
export const nothingFound = (query: string) => `Nada encontrado para ${quoted(query)}.`
export const CARDIO = 'Cardio'
export const CARDIO_MINUTES = 'Minutos de cardio'
export const EXERCISE = 'Exercício'
export const NO_EQUIPMENT = 'Sem material'
export const NO_SETS = 'sem séries'
export const setCount = (n: number) => plural(n, 'série', 'séries')
export const weeksDone = (n: number) => plural(n, 'semana feita', 'semanas feitas')
export const noteOf = (name: string) => `Nota de ${name}`
export const swapOf = (name: string) => `Trocar ${name}`
export const END_FEEL = 'No fim do treino'
export const BODY_FEEL = 'Como está o corpo'
export const START_HERE = 'Começar aqui'
