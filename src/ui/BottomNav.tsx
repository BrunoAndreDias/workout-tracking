import { DumbbellIcon, HomeIcon } from './icons.tsx'

export type Section = 'home' | 'workout'

interface Props {
  section: Section
  onSection: (section: Section) => void
}

const SECTIONS = [
  { id: 'home', label: 'Início', Icon: HomeIcon },
  { id: 'workout', label: 'Treino', Icon: DumbbellIcon },
] as const

export function BottomNav({ section, onSection }: Props) {
  return (
    <nav className="bottom-nav" aria-label="Secções">
      {SECTIONS.map(({ id, label, Icon }) => (
        <button key={id} type="button" aria-current={id === section ? 'page' : undefined} onClick={() => onSection(id)}>
          <Icon />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  )
}
