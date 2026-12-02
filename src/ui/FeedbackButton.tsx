import { useEffect, useId, useState } from 'react'
import { isRecord } from '../domain/records.ts'
import { parseFeedbackReply } from '../domain/storeProtocol.ts'
import { FeedbackIcon } from './icons.tsx'
import { Notice } from './Notice.tsx'
import { Panel } from './Panel.tsx'

type Filing = { readonly state: 'idle' } | { readonly state: 'sending' } | { readonly state: 'failed'; readonly error: string }

async function postFeedback(title: string, description: string): Promise<string | null> {
  const res = await fetch('/api/feedback', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title, description, page: window.location.hash || '#treino' }),
  }).catch(() => null)
  if (!res) return 'Sem ligação ao servidor.'
  const reply = parseFeedbackReply(await res.json().catch(() => null))
  if (!reply) return `O servidor respondeu ${res.status} com uma resposta inválida.`
  if (res.ok && reply.issueUrl) return null
  return reply.error ?? `O servidor respondeu ${res.status}.`
}

async function feedbackEnabled(): Promise<boolean> {
  let body: unknown
  try {
    const res = await fetch('/api/feedback')
    if (!res.ok) return false
    body = await res.json()
  } catch {
    return false
  }
  return isRecord(body) && body.enabled === true
}

function useFeedbackAvailable(): boolean {
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    let live = true
    void feedbackEnabled().then((enabled) => live && setAvailable(enabled))
    return () => {
      live = false
    }
  }, [])
  return available
}

export function FeedbackButton() {
  const available = useFeedbackAvailable()
  const formId = useId()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [filing, setFiling] = useState<Filing>({ state: 'idle' })

  if (!available) return null

  const submit = async () => {
    setFiling({ state: 'sending' })
    const error = await postFeedback(title, description)
    if (error !== null) {
      setFiling({ state: 'failed', error })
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
