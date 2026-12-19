import { decimalText } from '../domain/numbers.ts'
import type { RunReview } from '../modules/block-state/index.ts'

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
export const quoted = (name: string) => `“${name}”`
export const midSentence = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

export const NO_SERVER = 'Sem ligação ao servidor.'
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
export const NOTHING_TO_CHANGE = 'Nada a mudar'
export const NAME_TAKEN = 'Esse nome já existe.'
export const startTitle = (sessionsOnDate: number) => (sessionsOnDate > 0 ? 'Outro treino' : 'Sem treino registado')
export const NO_SETS = 'sem séries'
export const setCount = (n: number) => `${decimalText(n)} ${n === 1 ? 'série' : 'séries'}`
export const weeksDone = (n: number) => plural(n, 'semana feita', 'semanas feitas')
export const reviewText = (review: RunReview, done: number) => (review.kind === 'stalled' ? `Estagnado há ${plural(review.weeks, 'semana', 'semanas')}` : `Há ${plural(done, 'semana', 'semanas')}`)
export const PRINCIPAL_STALLED = 'Principal estagnado: experimenta outra gama de repetições'
export const noteOf =(name: string) => `Nota de ${name}`
export const swapOf = (name: string) => `Trocar ${name}`
export const END_FEEL = 'No fim do treino'
export const BODY_FEEL = 'Como está o corpo'
export const START_HERE = 'Começar aqui'
export const BLOCKS_TITLE = 'Blocos'
export const MUSCLES_TITLE = 'Músculos por semana'
export const FINISH_WORKOUT = 'Terminar treino'
export const FEEL_QUESTION = 'Como correu?'
export const SUPERSET = 'Superset'

export const JOIN_WITH_NEXT = 'Juntar com o seguinte'

export const LEAVE_SUPERSET = 'Tirar do superset'
export const JOIN_ANOTHER = 'Fazer outro em conjunto'
export const roundHeading = (round: number, rounds: number) => `${SUPERSET} · ronda ${round} de ${rounds}`
export const joinedNotice = (count: number) => plural(count, 'exercício junto', 'exercícios juntos')
