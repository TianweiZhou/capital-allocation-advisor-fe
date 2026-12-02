import { useState } from 'react'
import { ACCESS_CODE_REQUIRED } from '../api'
import { FilePicker } from '../components/UploadForm'

export interface BatchFiles { history: File; plan: File | null; key: File | null; code: string }

interface Props {
  busy: boolean
  withAnswerKey?: boolean
  submitLabel: string
  onSubmit: (f: BatchFiles) => void
  onLoadSaved: (f: File) => void
}

export default function BatchUpload({ busy, withAnswerKey, submitLabel, onSubmit, onLoadSaved }: Props) {
  const [history, setHistory] = useState<File | null>(null)
  const [plan, setPlan] = useState<File | null>(null)
  const [key, setKey] = useState<File | null>(null)
  const [code, setCode] = useState('')
  const ready = history && (!ACCESS_CODE_REQUIRED || code.trim())

  return (
    <form className="card batch-upload" onSubmit={(e) => {
      e.preventDefault()
      if (history) onSubmit({ history, plan, key: withAnswerKey ? key : null, code: code.trim() })
    }}>
      <div className="drops">
        <FilePicker label="Company histories" file={history} onChange={setHistory}
          hint="One file, many companies: company_id, month, mrr, new_mrr, churned_mrr, marketing, other_opex, cogs, cash." />
        <FilePicker label="Next 6 months plan" file={plan} onChange={setPlan} optional
          hint="company_id, move, month, marketing, other_opex. Without it, costs follow their recent trend." />
        {withAnswerKey && (
          <FilePicker label="Answer key" file={key} onChange={setKey} optional
            hint="company_id, move, best_move, regret. Test data only: scores how often we pick the best move." />
        )}
      </div>
      {ACCESS_CODE_REQUIRED && (
        <label className="field">
          <span>Access code</span>
          <input type="password" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
        </label>
      )}
      <div className="actions">
        <button type="submit" disabled={!ready || busy}>{busy ? 'Forecasting every company…' : submitLabel}</button>
        <label className="linklike">
          <input type="file" accept=".json,application/json" hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onLoadSaved(f); e.target.value = '' }} />
          or load saved results
        </label>
      </div>
    </form>
  )
}
