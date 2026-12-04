import { useState } from 'react'
import { ACCESS_CODE_REQUIRED } from '../api'

interface Props {
  busy: boolean
  onSubmit: (history: File, plan: File | null, code: string) => void
}

export function FilePicker(props: { label: string; hint: string; file: File | null; onChange: (f: File | null) => void; optional?: boolean; accept?: string }) {
  const [over, setOver] = useState(false)
  return (
    <label
      className={`drop ${over ? 'drop-over' : ''} ${props.file ? 'drop-filled' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); props.onChange(e.dataTransfer.files[0] ?? null) }}
    >
      <input type="file" accept={props.accept ?? ".csv,text/csv"} onChange={(e) => props.onChange(e.target.files?.[0] ?? null)} />
      <span className="drop-title">
        {props.label} {props.optional && <span className="muted">(optional)</span>}
      </span>
      <span className="drop-file">{props.file ? props.file.name : 'Drop a CSV here or click to choose'}</span>
      <span className="muted small">{props.hint}</span>
    </label>
  )
}

export default function UploadForm({ busy, onSubmit }: Props) {
  const [history, setHistory] = useState<File | null>(null)
  const [plan, setPlan] = useState<File | null>(null)
  const [code, setCode] = useState('')
  const ready = history && (!ACCESS_CODE_REQUIRED || code.trim())

  return (
    <form className="card upload" onSubmit={(e) => { e.preventDefault(); if (history) onSubmit(history, plan, code.trim()) }}>
      <h2>Upload your data</h2>
      <div className="drops">
        <FilePicker
          label="Monthly history"
          hint="Columns: month, mrr, new_mrr, churned_mrr, marketing, other_opex, cogs, cash. At least 18 months."
          file={history}
          onChange={setHistory}
        />
        <FilePicker
          label="Next 6 months plan"
          hint="Columns: month, other_opex, and optionally cogs_rate. Without it, costs continue their recent trend."
          file={plan}
          onChange={setPlan}
          optional
        />
      </div>
      {ACCESS_CODE_REQUIRED && (
        <label className="field">
          <span>Access code</span>
          <input type="password" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
        </label>
      )}
      <button type="submit" disabled={!ready || busy}>{busy ? 'Running forecast…' : 'Get recommendation'}</button>
      {busy && <p className="muted small">The first run after a quiet period can take up to a minute while the model wakes up.</p>}
    </form>
  )
}
