import { useMemo, useState } from 'react'
import BatchUpload, { type BatchFiles } from '../batch/BatchUpload'
import { TEST_SET } from '../batch/benchmarks'
import { CompanyChart } from '../batch/charts'
import { downloadCsv, downloadJson } from '../batch/exports'
import { MOVE_COLOR, MOVE_KEYS, MOVE_LABEL, type BatchCompany, type BatchResult, type MoveKey } from '../batch/types'
import { money, pct } from '../format'

interface Props {
  result: BatchResult | null
  busy: boolean
  onRun: (f: BatchFiles) => void
  onLoadSaved: (f: File) => void
  onReset: () => void
}

const ACTION: Record<MoveKey, string> = {
  minus40: 'Cut marketing 40%', minus20: 'Cut marketing 20%', hold: 'Keep marketing as planned',
  plus20: 'Raise marketing 20%', plus40: 'Raise marketing 40%',
}
const side = (k: MoveKey) => (k.startsWith('minus') ? 'cut' : k === 'hold' ? 'hold' : 'grow')
const sum3 = (v: number[]) => v.slice(0, 3).reduce((a, b) => a + b, 0)
const runwayTxt = (m: number | null) => (m === null ? 'not burning cash' : `${m.toFixed(0)} months`)
const under12 = (m: number | null) => m !== null && m < 12

type Filter = 'all' | 'grow' | 'hold' | 'cut' | 'alert' | 'low'
type Sort = 'id' | 'growth' | 'runway'

function Detail({ c }: { c: BatchCompany }) {
  const k = c.recommendation.move
  const m = c.moves[k]
  const hold = c.moves.hold
  const delta = sum3(m.marketing) - sum3(hold.marketing)
  return (
    <div className="pitch-detail">
      <div className="pitch-detail-head">
        <div>
          <p className="eyebrow">Company {c.company_id}</p>
          <h3 style={{ color: MOVE_COLOR[k] }}>{ACTION[k]}</h3>
        </div>
        <span className={`badge ${c.recommendation.confidence === 'low' ? 'badge-low' : 'badge-ok'}`}>
          {c.recommendation.confidence === 'low' ? 'Close call' : 'Clear choice'}
        </span>
      </div>
      <ul className="pitch-facts">
        <li><b>{pct(m.growth)}</b> likely revenue growth next quarter, counting the later marketing payback
          (vs {pct(hold.growth)} if nothing changes)</li>
        <li><b>{runwayTxt(m.runway_months)}</b> of runway at the lowest point next quarter
          {under12(hold.runway_months) && !under12(m.runway_months) && <> — <b className="good">back above the 12-month line</b></>}
          {under12(m.runway_months) && <> — <b className="bad">below 12 months, watch cash</b></>}</li>
        <li><b>{delta === 0 ? 'No change' : `${delta > 0 ? '+' : '−'}${money(Math.abs(delta)).replace('−', '')}`}</b> marketing next quarter vs the current plan</li>
      </ul>
      <CompanyChart c={c} focus height={260} />
      {c.recommendation.confidence === 'low' && (
        <p className="muted small">Close call: the top two options score almost the same, so either is reasonable.</p>
      )}
    </div>
  )
}

export default function Pitch({ result, busy, onRun, onLoadSaved, onReset }: Props) {
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('id')
  const [sel, setSel] = useState<string | null>(null)
  const r = result

  const rows = useMemo(() => {
    if (!r) return []
    const list = r.companies.filter((c) => {
      const k = c.recommendation.move
      if (filter === 'alert') return under12(c.moves.hold.runway_months)
      if (filter === 'low') return c.recommendation.confidence === 'low'
      return filter === 'all' || side(k) === filter
    })
    const rec = (c: BatchCompany) => c.moves[c.recommendation.move]
    if (sort === 'growth') list.sort((a, b) => rec(b).growth - rec(a).growth)
    if (sort === 'runway') list.sort((a, b) => (rec(a).runway_months ?? 1e9) - (rec(b).runway_months ?? 1e9))
    return list
  }, [r, filter, sort])

  if (!r) {
    return (
      <div className="pitch">
        <section className="pitch-hero">
          <p className="pitch-tag">Pacemaker · capital allocation advisor</p>
          <h1>Every company’s next marketing move.<br /><em>In seconds.</em></h1>
          <p className="pitch-sub">Upload your portfolio. For each startup we forecast revenue, cash and runway under five
            budget options and tell you which one to take next quarter, grow, hold or cut, without running out of cash.</p>
          <div className="pitch-proof">
            <div><b>{pct(TEST_SET.right, 0)}</b><span>best move picked on a 200-company test (chance: 20%)</span></div>
            <div><b>~3 s</b><span>for 200 companies</span></div>
            <div><b>0</b><span>model training needed</span></div>
          </div>
        </section>
        <BatchUpload busy={busy} submitLabel="Analyse my portfolio" onSubmit={onRun} onLoadSaved={onLoadSaved} />
        <HowItWorks />
      </div>
    )
  }

  const s = r.summary
  const counts = { cut: s.move_counts.minus40 + s.move_counts.minus20, hold: s.move_counts.hold, grow: s.move_counts.plus20 + s.move_counts.plus40 }
  const chosen = r.companies.find((c) => c.company_id === sel) ?? rows[0] ?? r.companies[0]
  const ev = r.evaluation

  return (
    <div className="pitch">
      <section className="pitch-hero compact">
        <p className="pitch-tag">Your portfolio · next quarter</p>
        <h1>{s.companies} companies analysed in {r.elapsed_seconds.toFixed(1)} seconds</h1>
        <div className="pitch-kpis">
          <div><b>{counts.grow}</b><span>should <em>invest more</em> in marketing</span></div>
          <div><b>{counts.hold}</b><span>should <em>hold</em> the plan</span></div>
          <div><b>{counts.cut}</b><span>should <em>cut</em> to protect cash</span></div>
          <div><b>{s.runway_risk_if_hold} → {s.runway_risk_recommended}</b><span>companies below 12 months of runway, current plan → our plan</span></div>
        </div>
        <div className="split-bar" aria-label="Recommendation split">
          {MOVE_KEYS.map((k) => s.move_counts[k] > 0 && (
            <div key={k} style={{ flex: s.move_counts[k], background: MOVE_COLOR[k] }} title={`${MOVE_LABEL[k]}: ${s.move_counts[k]}`}>
              {s.move_counts[k] >= s.companies * 0.06 && <span>{MOVE_LABEL[k]} · {s.move_counts[k]}</span>}
            </div>
          ))}
        </div>
      </section>

      <section className="pitch-grid">
        <div className="card pitch-table-card">
          <div className="pitch-filters">
            {([['all', 'All'], ['grow', 'Invest'], ['hold', 'Hold'], ['cut', 'Cut'], ['alert', 'Runway alert'], ['low', 'Close calls']] as [Filter, string][]).map(([f, label]) => (
              <button key={f} type="button" className={filter === f ? 'chip on' : 'chip'} onClick={() => setFilter(f)}>{label}</button>
            ))}
          </div>
          <div className="pitch-table-wrap">
            <table>
              <thead>
                <tr>
                  <th><button type="button" className="th-btn" onClick={() => setSort('id')}>Company</button></th>
                  <th>Recommendation</th>
                  <th className="num"><button type="button" className="th-btn" onClick={() => setSort('growth')}>Growth ▾</button></th>
                  <th className="num"><button type="button" className="th-btn" onClick={() => setSort('runway')}>Runway ▴</button></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const k = c.recommendation.move
                  const m = c.moves[k]
                  return (
                    <tr key={c.company_id} className={chosen?.company_id === c.company_id ? 'chosen' : ''} onClick={() => setSel(c.company_id)}>
                      <td>{c.company_id}</td>
                      <td><span className="move-pill" style={{ background: MOVE_COLOR[k] }}>{MOVE_LABEL[k]}</span>
                        {c.recommendation.confidence === 'low' && <span className="muted small"> close call</span>}</td>
                      <td className="num">{pct(m.growth)}</td>
                      <td className={`num ${under12(m.runway_months) ? 'bad' : ''}`}>{m.runway_months === null ? '∞' : m.runway_months.toFixed(0)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {rows.length === 0 && <p className="muted">No companies in this view.</p>}
          </div>
        </div>
        <div className="card">{chosen && <Detail c={chosen} />}</div>
      </section>

      <section className="pitch-trust">
        <div>
          <h2>Why trust it</h2>
          <p>{ev
            ? <>On this upload’s answer key it picked the best move for <b>{pct(ev.right_move, 0)}</b> of companies (chance: 20%), losing on average <b>{ev.avg_regret.toFixed(2)}</b> score points vs a perfect choice (random: {ev.random_regret.toFixed(1)}).</>
            : <>On a 200-company test it picked the best move for <b>{pct(TEST_SET.right, 0)}</b> of companies (chance: 20%), losing on average just <b>{TEST_SET.regret}</b> score points vs a perfect choice (random: {TEST_SET.random}).</>}</p>
          <p className="muted small">Revenue is forecast by Amazon’s open Chronos-2 model with no training on your data; cash and runway are calculated, not guessed.</p>
        </div>
        <div className="actions">
          <button type="button" onClick={() => downloadCsv(r)}>Download the plan (Excel CSV)</button>
          <button type="button" className="secondary" onClick={() => downloadJson(r)}>Save results</button>
          <button type="button" className="secondary" onClick={onReset}>New upload</button>
        </div>
      </section>
      <HowItWorks />
    </div>
  )
}

function HowItWorks() {
  return (
    <section className="pitch-how">
      <div><span>1</span><b>Forecast</b><p>A pre-trained AI model forecasts each company’s new revenue and a likely range.</p></div>
      <div><span>2</span><b>Learn from the portfolio</b><p>How marketing moves revenue, and how many months later, is learned across all your companies.</p></div>
      <div><span>3</span><b>Decide</b><p>Five budget options are scored on growth and runway; the best one is recommended, with close calls flagged.</p></div>
    </section>
  )
}
