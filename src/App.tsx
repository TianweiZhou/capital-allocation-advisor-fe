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
// The one-company page is hidden for now; set to true to bring it back (#/single).
const SHOW_SINGLE = false
const PAGES: [Page, string][] = [['pitch', 'Business pitch'], ['academic', 'Academic'],
  ...(SHOW_SINGLE ? [['single', 'One company'] as [Page, string]] : [])]
const pageFromHash = (): Page => {
  const h = window.location.hash.replace('#/', '')
  if (h === 'academic') return h
  if (SHOW_SINGLE && h === 'single') return h
  return 'pitch' // home page; anything else lands here
}
// show #/pitch in the address bar when opening the bare URL
if (!/^#\/(pitch|academic|single)/.test(window.location.hash)) window.history.replaceState(null, '', '#/pitch')
const companyFromHash = () => {
  const m = window.location.hash.match(/^#\/pitch\/company\/(.+)$/)
  return m ? decodeURIComponent(m[1]) : null
}

// Results stay in this browser tab only (sessionStorage, cleared when the tab closes) so a reload keeps them.
const SAVE_KEY = 'pacemaker:batch'
function loadSession(): BatchResult | null {
  try { return JSON.parse(sessionStorage.getItem(SAVE_KEY) ?? 'null') } catch { return null }
}
function saveSession(b: BatchResult | null) {
  try { if (b) sessionStorage.setItem(SAVE_KEY, JSON.stringify(b)); else sessionStorage.removeItem(SAVE_KEY) } catch { /* too large: skip */ }
}

export default function App() {
  const [page, setPage] = useState<Page>(pageFromHash)
  const [companyId, setCompanyId] = useState<string | null>(companyFromHash)
  const [report, setReport] = useState<R | null>(null)
  const [batch, setBatchState] = useState<BatchResult | null>(loadSession)
  const setBatch = (b: BatchResult | null) => { setBatchState(b); saveSession(b) }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const on = () => { setPage(pageFromHash()); setCompanyId(companyFromHash()); setError(null) }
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
        <a className="brand" href="#/pitch">Pacemaker</a>
        <div>
          {PAGES.map(([p, label]) => (
            <a key={p} href={`#/${p}`} className={page === p ? 'on' : ''}>{label}</a>
          ))}
        </div>
      </nav>
      {error && <p className="card error page-error" role="alert">{error}</p>}
      {page === 'academic' && (
        <main className="wide"><Academic result={batch} busy={busy} onRun={runBatch} onLoadSaved={loadSaved} onReset={resetBatch} /></main>
      )}
      {page === 'pitch' && (
        <main className="pitch-page"><Pitch result={batch} companyId={companyId} busy={busy} onRun={runBatch} onLoadSaved={loadSaved} onReset={resetBatch} /></main>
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
