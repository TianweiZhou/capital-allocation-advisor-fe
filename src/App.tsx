import { useState } from 'react'
import { analyze } from './api'
import Report from './components/Report'
import UploadForm from './components/UploadForm'
import type { Report as R } from './types'

export default function App() {
  const [report, setReport] = useState<R | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(history: File, plan: File | null, code: string) {
    setBusy(true)
    setError(null)
    try {
      setReport(await analyze(await history.text(), plan ? await plan.text() : null, code))
      window.scrollTo({ top: 0 })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main>
      <header>
        <h1>Capital Allocation Advisor</h1>
        <p className="muted">
          Which marketing budget move next quarter reaches <b>15% revenue growth</b> while keeping <b>12 months of runway</b>?
          Forecasts by Chronos-2; costs, burn and runway calculated from the forecast.
        </p>
      </header>
      {report ? (
        <Report r={report} onReset={() => { setReport(null); setError(null) }} />
      ) : (
        <UploadForm busy={busy} onSubmit={run} />
      )}
      {error && <p className="card error" role="alert">{error}</p>}
    </main>
  )
}
