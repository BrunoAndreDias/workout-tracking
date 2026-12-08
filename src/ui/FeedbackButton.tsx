import { useEffect, useId, useState } from 'react'
import { feedbackEnabled, postFeedback } from './feedbackRequests.ts'
import { FeedbackIcon } from './icons.tsx'
import { Notice } from './Notice.tsx'
import { Panel } from './Panel.tsx'

type Filing = { readonly state: 'idle' } | { readonly state: 'sending' } | { readonly state: 'failed'; readonly error: string }

const FEEDBACK_TIMEOUT_MS = 20_000
const ENABLED_TIMEOUT_MS = 4000

type Availability = 'checking' | 'on' | 'off'

function useFeedbackAvailability(): Availability {
  const [availability, setAvailability] = useState<Availability>('checking')
  useEffect(() => {
    let live = true
    void feedbackEnabled(globalThis.fetch, ENABLED_TIMEOUT_MS).then((enabled) => live && setAvailability(enabled ? 'on' : 'off'))
    return () => {
      live = false
    }
  }, [])
  return availability
}

export function FeedbackButton() {
  const availability = useFeedbackAvailability()
  const formId = useId()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [filing, setFiling] = useState<Filing>({ state: 'idle' })

  if (availability !== 'on') return <span hidden data-feedback={availability} />

  const submit = async () => {
    setFiling({ state: 'sending' })
    const outcome = await postFeedback(globalThis.fetch, { title, description, page: window.location.hash || '#treino' }, FEEDBACK_TIMEOUT_MS)
    if (!outcome.ok) {
      setFiling({ state: 'failed', error: outcome.error })
      return
    }
    setFiling({ state: 'idle' })
    setTitle('')
    setDescription('')
    setOpen(false)
  }

  return (
    <>
      <button type="button" className="feedback-fab" aria-label="Enviar feedback" onClick={() => setOpen(true)}>
        <FeedbackIcon />
      </button>
      {open && (
        <Panel eyebrow="Enviar feedback" title="Nova issue no GitHub" onClose={() => setOpen(false)}>
          <form
            id={formId}
            className="panel-body feedback-form"
            onSubmit={(e) => {
              e.preventDefault()
              void submit()
            }}
          >
            <p className="hint-text">Cria uma issue no repositório do Treino com o gh deste Mac, em teu nome.</p>
            <label className="field">
              <span className="field-label">Título</span>
              <input className="field-input" required value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">O que aconteceu?</span>
              <textarea className="notes-input grows" required rows={5} value={description} onChange={(e) => setDescription(e.target.value)} />
            </label>
            {filing.state === 'failed' && <Notice tone="error">Não foi possível criar a issue: {filing.error}</Notice>}
          </form>
          <div className="panel-foot form-actions">
            <button type="submit" form={formId} className="primary" disabled={filing.state === 'sending'}>
              {filing.state === 'sending' ? 'A criar a issue…' : 'Criar issue'}
            </button>
          </div>
        </Panel>
      )}
    </>
  )
}
