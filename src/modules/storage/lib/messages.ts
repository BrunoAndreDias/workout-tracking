import type { Exercise } from '../../../domain/workouts.ts'

export const UNCHANGED = 'Não foi alterado nada.'
export const NO_SPACE = 'o armazenamento do navegador não tem espaço'

export const UNREAD_BROWSER = 'Não foi possível ler os dados deste navegador'

export const NOT_A_BACKUP = 'Este ficheiro não é uma cópia de segurança do Treino.'
export const UNKNOWN_VERSION = 'Esta cópia de segurança é de uma versão que a app não conhece.'
export const NO_STORES = 'A cópia de segurança está danificada: faltam os dados.'
export const invalidStore = (label: string) => `A cópia de segurança está danificada: os dados de ${label} não são válidos. ${UNCHANGED}`
export const clashError = (first: Exercise, second: Exercise, mine: Exercise) =>
  `Não foi possível juntar: os exercícios “${first.name}” e “${second.name}” do ficheiro são ambos o teu “${mine.name}”. ${UNCHANGED}`
export const PLANS_CLASH = `Não foi possível juntar: os planos de treino do ficheiro entram em conflito com os teus. ${UNCHANGED}`
export const SESSIONS_BREAK_A_RULE = `Não foi possível juntar: juntos aos teus, os treinos do ficheiro quebrariam uma regra. ${UNCHANGED}`
export const EQUIPMENT_CLASH = `Não foi possível juntar: o material do ficheiro entra em conflito com o teu. ${UNCHANGED}`
export const APPLY_FAILED = `Não foi possível guardar os dados: ${NO_SPACE}. ${UNCHANGED}`
export const UNREAD = `${UNREAD_BROWSER}. Recarrega a página antes de importar. ${UNCHANGED}`
export const COPY_FAILED = `Não foi possível guardar uma cópia dos dados atuais antes de os substituir: ${NO_SPACE}. ${UNCHANGED}`
export const RESTORE_FAILED = 'Não foi possível guardar os dados e também não foi possível repor os anteriores. Exporta uma cópia antes de recarregar.'
