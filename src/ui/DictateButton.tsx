import { MicIcon, StopIcon } from './icons.tsx'
import { Notice } from './Notice.tsx'
import { useDictation } from './useDictation.ts'

export function DictateButton({ onText }: { onText: (text: string) => void }) {
  const dictation = useDictation(onText)
  if (!dictation.supported) return null
  const { state, recording, busy, failed, status, toggle } = dictation

  return (
    <>
      <button
        type="button"
        className={`icon-btn dictate-btn${recording ? ' recording' : ''}`}
        aria-label={recording ? 'Parar ditado' : 'Ditar nota'}
        aria-pressed={recording}
        data-state={state}
        disabled={busy}
        onClick={toggle}
      >
        {recording ? <StopIcon /> : <MicIcon />}
      </button>
      <Notice tone={failed ? 'error' : 'info'} className="dictate-status">
        {status}
      </Notice>
    </>
  )
}
