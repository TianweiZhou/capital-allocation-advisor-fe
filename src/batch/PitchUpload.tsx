import { useEffect, useState } from 'react'
import { ACCESS_CODE_REQUIRED } from '../api'
import type { BatchFiles } from './BatchUpload'

const HISTORY_COLS = ['company_id', 'month', 'mrr', 'new_mrr', 'churned_mrr', 'marketing', 'other_opex', 'cogs', 'cash']
const PLAN_COLS = ['company_id', 'move', 'month', 'marketing', 'other_opex']

interface Summary { text: string; missing: string[] }

/** Reads the file in the browser only (nothing is sent or logged): rows, companies, missing columns. */
async function summarize(f: File, cols: string[]): Promise<Summary> {
  const lines = (await f.text()).split(/\r?\n/).filter((l) => l.trim())
  const head = (lines[0] ?? '').replace(/^\uFEFF/, '').split(',').map((s) => s.trim().toLowerCase().replace(/^"|"$/g, ''))
  const rows = Math.max(lines.length - 1, 0)
  const ci = head.indexOf('company_id')
  const companies = ci >= 0 ? new Set(lines.slice(1).map((l) => l.split(',')[ci])).size : 0
  return {
    text: `${companies ? `${companies.toLocaleString()} ${companies === 1 ? 'company' : 'companies'} · ` : ''}${rows.toLocaleString()} ${rows === 1 ? 'row' : 'rows'}`,
    missing: cols.filter((c) => !head.includes(c)),
  }
}

const size = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`)

function UploadIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="pu-icon-up">
      <path d="M24 31V15M17 21.5 24 14.5l7 7" /><path d="M15 33h18" />
    </svg>
  )
}

function Tick() {
  return (
    <svg viewBox="0 0 52 52" aria-hidden="true" className="pu-tick">
      <circle cx="26" cy="26" r="24" className="pu-tick-ring" />
      <path d="M15 27.5 22.5 35 37.5 19" className="pu-tick-mark" />
    </svg>
  )
}

interface DropProps {
  step: string
  label: string
  optional?: boolean
  cols: string[]
  note?: string
  file: File | null
  onChange: (f: File | null) => void
}

/** One drop tile: empty → drag over → done (animated tick, file summary). */
function Drop({ step, label, optional, cols, note, file, onChange }: DropProps) {
  const [over, setOver] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)

  useEffect(() => {
    let live = true
    setSummary(null)
    if (file) summarize(file, cols).then((s) => { if (live) setSummary(s) }).catch(() => { /* summary is optional */ })
    return () => { live = false }
  }, [file, cols])

  const pick = (f: File | null | undefined) => {
    if (!f) return
    if (!/\.csv$/i.test(f.name) && f.type !== 'text/csv') {
      setError(`“${f.name}” isn’t a CSV file. Save it as CSV from Excel and try again.`)
      return
    }
    setError(null)
    onChange(f)
  }

  const state = file ? 'done' : over ? 'over' : error ? 'error' : 'empty'
  return (
    <div className={`pu-drop is-${state}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) }}
      onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]) }}>
      <label className="pu-hit">
        <input type="file" accept=".csv,text/csv" className="pu-input"
          onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
        <span className="pu-badge" aria-hidden="true">{file ? <Tick key={file.name + file.size} /> : <UploadIcon />}</span>
        <span className="pu-body">
          <span className="pu-head">
            <span className="pu-step">{step}</span>
            <b>{label}</b>
            <span className={`pu-tag${optional ? '' : ' req'}`}>{optional ? 'Optional' : 'Required'}</span>
          </span>
          {file ? (
            <span className="pu-file" aria-live="polite">
              <span className="pu-name">{file.name}</span>
              <span className="pu-meta">{size(file.size)}{summary && ` · ${summary.text}`}</span>
            </span>
          ) : (
            <span className="pu-cta">{over ? 'Release to upload' : <>Drop a CSV here or <u>browse</u></>}</span>
          )}
        </span>
      </label>
      {file && (
        <button type="button" className="pu-remove" onClick={() => onChange(null)} aria-label={`Remove ${label} file`}>×</button>
      )}
      {error && <p className="pu-msg warn" role="alert">{error}</p>}
      {summary && summary.missing.length > 0 && (
        <p className="pu-msg warn">Missing column{summary.missing.length > 1 ? 's' : ''}: {summary.missing.join(', ')}. Check the header row.</p>
      )}
      {!file && (
        <div className="pu-cols" aria-label="Expected columns">
          {cols.map((c) => <code key={c}>{c}</code>)}
          {note && <span className="pu-note">{note}</span>}
        </div>
      )}
    </div>
  )
}

interface Props {
  busy: boolean
  onSubmit: (f: BatchFiles) => void
  onLoadSaved: (f: File) => void
}

/** Portfolio upload for the business pitch page. */
export default function PitchUpload({ busy, onSubmit, onLoadSaved }: Props) {
  const [history, setHistory] = useState<File | null>(null)
  const [plan, setPlan] = useState<File | null>(null)
  const [code, setCode] = useState('')
  const ready = !!history && (!ACCESS_CODE_REQUIRED || !!code.trim())

  return (
    <form className="pu" onSubmit={(e) => {
      e.preventDefault()
      if (history) onSubmit({ history, plan, key: null, code: code.trim() })
    }}>
      <div className="pu-grid">
        <Drop step="01" label="Company histories" cols={HISTORY_COLS} file={history} onChange={setHistory} />
        <Drop step="02" label="Next 6 months plan" optional cols={PLAN_COLS} file={plan} onChange={setPlan}
          note="Without it, costs follow their recent trend." />
      </div>
      {ACCESS_CODE_REQUIRED && (
        <label className="pu-code">
          <span>Access code</span>
          <input type="password" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
        </label>
      )}
      <div className="pu-actions">
        <button type="submit" className={`p-btn pu-go${ready ? ' ready' : ''}`} disabled={!ready || busy}>
          {busy ? <><span className="pu-spin" aria-hidden="true" />Forecasting every company…</> : <>Analyse portfolio <span aria-hidden="true">→</span></>}
        </button>
        <span className="pu-hint">{busy ? 'About 3 seconds for 200 companies.' : ready ? 'Ready when you are.' : 'Add the company histories to start.'}</span>
        <label className="pu-saved">
          <input type="file" accept=".json,application/json" className="pu-input"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onLoadSaved(f); e.target.value = '' }} />
          Load saved results
        </label>
      </div>
    </form>
  )
}
