export type PerfRun = { comparing: boolean; failed: boolean; weeks: number; recordedWeeks: number; noWrite: boolean }

type PerfRecord = { write: true } | { write: false; reason?: string }

export function perfRecord(run: PerfRun): PerfRecord {
  if (run.comparing) return { write: false }
  if (run.failed) return { write: false, reason: 'the run had page errors' }
  if (run.weeks !== run.recordedWeeks) return { write: false, reason: `--weeks ${run.weeks} is not the recorded ${run.recordedWeeks}` }
  if (run.noWrite) return { write: false }
  return { write: true }
}
