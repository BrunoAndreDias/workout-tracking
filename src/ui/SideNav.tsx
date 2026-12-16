import { useId, useState } from 'react'
import { DEVICE_ADDRESS } from '../modules/storage/addresses.ts'
import { ClipboardIcon, DumbbellIcon, HomeIcon, LogoMark, PlanIcon, SidebarIcon } from './icons.tsx'
import { SettingsButton } from './SettingsButton.tsx'
import { useStorageSession } from './storageSessionContext.ts'
import { ThemeToggle } from './ThemeToggle.tsx'
import { useRoomForOpenSidebar } from './useMedia.ts'
import type { WorkoutTab } from './WorkoutView.tsx'

export type Destination = 'home' | WorkoutTab

type Fold = 'folded' | 'open'

interface Props {
  current: Destination
  onPick: (destination: Destination) => void
}

const HOME = { id: 'home', label: 'Início', short: 'Início', Icon: HomeIcon } as const
const WORKOUT = [
  { id: 'log', label: 'Registo', short: 'Registo', Icon: ClipboardIcon },
  { id: 'plan', label: 'Plano de treino', short: 'Plano', Icon: PlanIcon },
  { id: 'equipment', label: 'Material', short: 'Material', Icon: DumbbellIcon },
] as const

const isFold = (value: string | undefined): value is Fold => value === 'folded' || value === 'open'

const storedFold = (): Fold | null => {
  const value = document.documentElement.dataset.sidebar
  return isFold(value) ? value : null
}

export function SideNav({ current, onPick }: Props) {
  const session = useStorageSession()
  const roomy = useRoomForOpenSidebar()
  const groupId = useId()
  const [stored, setStored] = useState(storedFold)
  const folded = (stored ?? (roomy ? 'open' : 'folded')) === 'folded'

  function toggle() {
    const next: Fold = folded ? 'open' : 'folded'
    document.documentElement.dataset.sidebar = next
    session.saveDeviceValue(DEVICE_ADDRESS.sidebar, next)
    setStored(next)
  }

  const item = ({ id, label, short, Icon }: (typeof WORKOUT)[number] | typeof HOME) => (
    <button key={id} type="button" className="side-item" aria-label={label} title={folded ? label : undefined} aria-current={id === current ? 'page' : undefined} onClick={() => onPick(id)}>
      <Icon />
      <span className="side-full">{label}</span>
      <span className="side-short">{short}</span>
    </button>
  )

  return (
    <aside className={folded ? 'side-bar folded' : 'side-bar'}>
      <div className="side-head">
        <button type="button" className="icon-btn side-fold" aria-expanded={!folded} aria-label={folded ? 'Expandir a barra lateral' : 'Recolher a barra lateral'} title={folded ? 'Expandir' : 'Recolher'} onClick={toggle}>
          <SidebarIcon />
        </button>
        <span className="side-brand">
          <LogoMark />
          <span>Treino</span>
        </span>
      </div>
      <nav className="side-nav" aria-label="Secções">
        {item(HOME)}
        <div role="group" aria-labelledby={groupId} className="side-group">
          <p id={groupId} className="side-group-name">Treino</p>
          {WORKOUT.map(item)}
        </div>
      </nav>
      <div className="side-foot">
        <SettingsButton />
        <ThemeToggle />
      </div>
    </aside>
  )
}
