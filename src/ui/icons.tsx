const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const CloseIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
)

export const PlusIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
)

export const SearchIcon = () => (
  <svg className="search-icon" width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
    <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
  </svg>
)

export const ChevronIcon = ({ left }: { left: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d={left ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} /></svg>
)

export const CalendarIcon = () => (
  <svg className="calendar-icon" width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
    <rect x="4" y="5" width="16" height="16" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" />
  </svg>
)

export const MicIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
    <rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
)

export const StopIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
)

export const PencilIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
)

export const FeedbackIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12Z" /></svg>
)

export const CheckIcon = ({ inline }: { inline: boolean }) => (
  <svg className={inline ? 'inline-icon' : undefined} width="18" height="18" viewBox="0 0 24 24" {...stroke} strokeWidth={2.5} aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
)

export const SunIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
    <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
)

export const MoonIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></svg>
)

export const LeafIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z" /><path d="M2 21c0-3 1.9-5.4 5.1-6C9.5 14.5 12 13 13 12" /></svg>
)

export const CaretIcon = () => (
  <svg width="8" height="8" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true"><path d="M1 3h8L5 8Z" /></svg>
)

export const GearIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
    <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
  </svg>
)

export const HomeIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d="M4 11 12 4l8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z" /></svg>
)

export const DumbbellIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" /></svg>
)

export const ClipboardIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 3h6v3H9zM9 11h6M9 15h4" /></svg>
)

export const PlanIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="2" /><path d="M4 10h16M9 3v4M15 3v4M8 14h3M8 17h6" /></svg>
)

export const SidebarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /></svg>
)

export const LogoMark = () => (
  <svg className="side-mark" width="28" height="28" viewBox="0 0 48 48" aria-hidden="true">
    <g fill="currentColor"><circle cx="17" cy="11" r="9" /><rect x="5" y="34" width="30" height="3.4" rx="1.7" /><rect x="9" y="36" width="3" height="10" rx="1" /><rect x="28" y="36" width="3" height="10" rx="1" /><circle cx="8.5" cy="27.5" r="4.2" /></g>
    <circle className="side-mark-eye" cx="17" cy="11" r="2.4" />
    <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><path d="M14 30.5h17" strokeWidth="5.5" /><path d="M17 29V19" strokeWidth="4.2" /><path d="M30.5 30.5 38 38.5V46" strokeWidth="4.4" /></g>
  </svg>
)

export const SwapIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4" /></svg>
)

export const MoreIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
)
