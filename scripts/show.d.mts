export interface ShowOptions {
  from?: string
  dir: string
  port?: string | number
  open?: boolean
}

export function copyDatabase(from: string, to: string): Promise<void>

export function showApp(options: ShowOptions): Promise<string>
