import { MicIcon, StopIcon } from './icons.tsx'
import { Notice } from './Notice.tsx'
import { appendDictation } from '../modules/dictation/appendDictation.ts'
import { useDictation } from './useDictation.ts'

export function DictateButton({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const dictation = useDictation((text) => onChange(appendDictation(value, text)))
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
