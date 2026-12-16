import type { Outcome } from '../domain/outcome.ts'
import type { AppData } from '../modules/storage/session.ts'

export type BackupDialog =
  | { readonly kind: 'idle' }
  | { readonly kind: 'reading'; readonly pick: number }
  | { readonly kind: 'fileRejected'; readonly message: string }
  | { readonly kind: 'exportFailed'; readonly message: string }
  | { readonly kind: 'previewing'; readonly incoming: AppData }
  | { readonly kind: 'applyFailed'; readonly incoming: AppData; readonly message: string }

export type BackupEvent =
  | { readonly type: 'fileChosen'; readonly pick: number }
  | { readonly type: 'fileRead'; readonly pick: number; readonly read: Outcome<AppData> }
  | { readonly type: 'exported'; readonly result: Outcome<void> }
  | { readonly type: 'applyRefused'; readonly message: string }
  | { readonly type: 'closed' }

export const IDLE: BackupDialog = { kind: 'idle' }

export function backupDialogAfter(dialog: BackupDialog, event: BackupEvent): BackupDialog {
  switch (event.type) {
    case 'fileChosen':
      return { kind: 'reading', pick: event.pick }
    case 'fileRead':
      if (dialog.kind !== 'reading' || dialog.pick !== event.pick) return dialog
      return event.read.ok ? { kind: 'previewing', incoming: event.read.value } : { kind: 'fileRejected', message: event.read.error }
    case 'exported':
      if (!event.result.ok) return { kind: 'exportFailed', message: event.result.error }
      return dialog.kind === 'fileRejected' || dialog.kind === 'exportFailed' ? IDLE : dialog
    case 'applyRefused':
      return dialog.kind === 'previewing' || dialog.kind === 'applyFailed' ? { kind: 'applyFailed', incoming: dialog.incoming, message: event.message } : dialog
    case 'closed':
      return IDLE
  }
}

export const incomingOf = (dialog: BackupDialog): AppData | null => (dialog.kind === 'previewing' || dialog.kind === 'applyFailed' ? dialog.incoming : null)

export const noticeOf = (dialog: BackupDialog): string | null => (dialog.kind === 'fileRejected' || dialog.kind === 'exportFailed' ? dialog.message : null)
