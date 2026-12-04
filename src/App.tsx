import { useEffect, useState } from 'react'
import { analyze, analyzeBatch } from './api'
import type { BatchFiles } from './batch/BatchUpload'
import { readSaved } from './batch/exports'
import type { BatchResult } from './batch/types'
import Report from './components/Report'
import UploadForm from './components/UploadForm'
import Academic from './pages/Academic'
import Pitch from './pages/Pitch'
import type { Report as R } from './types'

type Page = 'single' | 'academic' | 'pitch'
const PAGES: [Page, string][] = [['pitch', 'Business pitch'], ['academic', 'Academic'], ['single', 'One company']]
const pageFromHash = (): Page => {
  const h = window.location.hash.replace('#/', '')
  return h === 'academic' || h === 'pitch' ? h : 'single'
}

export default function App() {
  const [page, setPage] = useState<Page>(pageFromHash)
  const [report, setReport] = useState<R | null>(null)
  const [batch, setBatch] = useState<BatchResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const on = () => { setPage(pageFromHash()); setError(null) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  async function guard(fn: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      window.scrollTo({ top: 0 })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const runSingle = (history: File, plan: File | null, code: string) => guard(async () =>
    setReport(await analyze(await history.text(), plan ? await plan.text() : null, code)))
  const runBatch = (f: BatchFiles) => guard(async () =>
    setBatch(await analyzeBatch(await f.history.text(), f.plan ? await f.plan.text() : null,
      f.key ? await f.key.text() : null, f.code)))
  const loadSaved = (file: File) => guard(async () => setBatch(await readSaved(file)))
  const resetBatch = () => { setBatch(null); setError(null) }

  return (
    <>
      <nav className="topnav">
        <span className="brand">Pacemaker</span>
        <div>
          {PAGES.map(([p, label]) => (
            <a key={p} href={`#/${p === 'single' ? '' : p}`} className={page === p ? 'on' : ''}>{label}</a>
          ))}
        </div>
      </nav>
      {error && <p className="card error page-error" role="alert">{error}</p>}
      {page === 'academic' && (
        <main className="wide"><Academic result={batch} busy={busy} onRun={runBatch} onLoadSaved={loadSaved} onReset={resetBatch} /></main>
      )}
      {page === 'pitch' && (
        <main className="pitch-page"><Pitch result={batch} busy={busy} onRun={runBatch} onLoadSaved={loadSaved} onReset={resetBatch} /></main>
      )}
      {page === 'single' && (
        <main>
          <header>
            <h1>Capital Allocation Advisor</h1>
            <p className="muted">
              Which marketing budget move next quarter scores best on <b>growth</b> and <b>runway</b>?
              Forecasts by Chronos-2; costs, burn and runway calculated from the forecast.
            </p>
          </header>
          {report ? (
            <Report r={report} onReset={() => { setReport(null); setError(null) }} />
          ) : (
            <UploadForm busy={busy} onSubmit={runSingle} />
          )}
        </main>
      )}
    </>
  )
}
