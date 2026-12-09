import type { ReactNode } from 'react'

type NoticeTone = 'error' | 'warning' | 'info'

export function Notice({ tone, className, children }: { tone: NoticeTone; className: string | null; children: ReactNode }) {
  return (
    <p className={`notice notice-${tone}${className === null ? '' : ` ${className}`}`} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </p>
  )
}
