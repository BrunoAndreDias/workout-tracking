import { useEffect, useId, useState } from 'react'
import { Notice } from './Notice.tsx'
import { Panel } from './Panel.tsx'

type Filing = { readonly state: 'idle' } | { readonly state: 'sending' } | { readonly state: 'filed'; readonly issueUrl: string } | { readonly state: 'failed'; readonly error: string }

async function postFeedback(title: string, description: string): Promise<Filing> {
  try {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title, description, page: window.location.hash || '#treino' }),
    })
    const body = (await res.json()) as { issueUrl?: string; error?: string }
    if (res.ok && body.issueUrl) return { state: 'filed', issueUrl: body.issueUrl }
    return { state: 'failed', error: body.error ?? `O servidor respondeu ${res.status}.` }
  } catch {
    return { state: 'failed', error: 'Sem ligação ao servidor.' }
  }
}

function useFeedbackAvailable(): boolean {
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    let live = true
    fetch('/api/feedback')
      .then((res) => (res.ok ? (res.json() as Promise<{ enabled?: unknown }>) : { enabled: false }))
      .then(({ enabled }) => live && setAvailable(enabled === true))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  return available
}

export function FeedbackSection() {
  const available = useFeedbackAvailable()
  const formId = useId()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [filing, setFiling] = useState<Filing>({ state: 'idle' })

  if (!available) return null

  const submit = async () => {
    setFiling({ state: 'sending' })
    const result = await postFeedback(title, description)
    setFiling(result)
    if (result.state !== 'filed') return
    setTitle('')
    setDescription('')
    setOpen(false)
  }

  return (
    <section className="feedback" aria-label="Feedback">
      <button type="button" className="secondary" onClick={() => setOpen(true)}>
        Enviar feedback
      </button>
      {filing.state === 'filed' && !open && (
        <Notice tone="info">
          Issue criada:{' '}
          <a href={filing.issueUrl} target="_blank" rel="noreferrer">
            {filing.issueUrl}
          </a>
        </Notice>
      )}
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
    </section>
  )
}
