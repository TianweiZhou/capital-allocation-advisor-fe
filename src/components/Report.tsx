import { money, months, pct, signedMoney } from '../format'
import type { Report as R } from '../types'
import { AccuracyChart, DecisionChart, ScenarioChart } from './Charts'

function downloadCsv(r: R) {
  const rows = [['month', 'move', 'marketing_per_month', 'mrr_forecast', 'mrr_likely_low', 'mrr_likely_high']]
  r.scenarios.forEach((s) =>
    r.months.forecast.forEach((m, i) =>
      rows.push([String(m), s.label, s.marketing.toFixed(0), s.mrr.forecast[i].toFixed(0),
        s.mrr.likely_low[i].toFixed(0), s.mrr.likely_high[i].toFixed(0)])))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' }))
  a.download = `marketing-scenarios${r.company_id ? `-company${r.company_id}` : ''}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

const Yes = ({ ok }: { ok: boolean }) => <span className={ok ? 'pill ok' : 'pill bad'}>{ok ? 'Yes' : 'No'}</span>

export default function Report({ r, onReset }: { r: R; onReset: () => void }) {
  const rec = r.recommendation
  const f = r.months.forecast
  const nq = `months ${f[0]}–${f[2]}`
  const lowConf = rec.confidence === 'low'
  const chosen = r.scenarios.find((s) => s.move === rec.move)!

  return (
    <div className="report">
      <section className={`card hero ${lowConf ? 'hero-low' : ''}`}>
        <div className="hero-top">
          <div>
            <p className="eyebrow">Recommended marketing move for next quarter ({nq})</p>
            <h2 className="hero-move">{rec.label}{rec.move !== 'hold' && ' marketing'}</h2>
            <p className="muted">{money(chosen.marketing)} per month, vs {money(r.snapshot.last_marketing)} last quarter</p>
          </div>
          <span className={`badge ${lowConf ? 'badge-low' : 'badge-ok'}`}>{lowConf ? 'Low confidence' : 'Normal confidence'}</span>
        </div>
        <p>{rec.reason}</p>
        <p className={lowConf ? 'warn' : 'muted'}>{rec.confidence_note}</p>
        {r.answer_key && (
          <p className="muted small">Answer key in the plan file says: <b>{r.scenarios.find((s) => s.move === r.answer_key!.move)?.label}</b> ({r.answer_key.matches ? 'match' : 'mismatch'}).</p>
        )}
        <div className="stats">
          <div><span>Growth (incl. delayed effect)</span><b>{pct(r.highlights.growth_min)} – {pct(r.highlights.growth_max)}</b><small>target {pct(r.targets.growth, 0)}</small></div>
          <div><span>Lowest runway next quarter</span><b>{r.highlights.runway_min === null ? '—' : `${r.highlights.runway_min.toFixed(1)} – ${r.highlights.runway_max!.toFixed(1)}`}</b><small>months, minimum {r.targets.min_runway_months}</small></div>
          <div><span>Marketing effect by month {f[f.length - 1]}</span><b>{signedMoney(r.highlights.marketing_effect_final_month)}</b><small>MRR, +40% vs −40%</small></div>
        </div>
      </section>

      <section className="card">
        <h3>Where the company is now</h3>
        <div className="stats">
          <div><span>Last MRR</span><b>{money(r.snapshot.last_mrr)}</b></div>
          <div><span>Last quarter revenue</span><b>{money(r.snapshot.last_quarter_revenue)}</b></div>
          <div><span>Marketing per month</span><b>{money(r.snapshot.last_marketing)}</b></div>
          <div><span>Cash</span><b>{money(r.snapshot.cash)}</b></div>
          <div><span>Current runway</span><b>{months(r.snapshot.current_runway_months)}</b></div>
          <div><span>Monthly churn</span><b>{pct(r.snapshot.churn_rate, 2)}</b><small>of last month's MRR</small></div>
        </div>
        <p className="muted small">Costs for the next 6 months: {r.snapshot.plan_source}. COGS = {pct(r.snapshot.cogs_rate, 1)} of MRR.</p>
      </section>

      <section className="card">
        <h3>Did new MRR follow marketing in the past?</h3>
        <p className={r.evidence.level === 'weak' ? 'warn' : ''}>{r.evidence.message}</p>
        <p className="muted small">
          {r.evidence.marketing_levels} different marketing levels in the history. Correlation of new MRR with marketing:{' '}
          {r.evidence.correlations.map((c) => `${c.lag === 0 ? 'same month' : `${c.lag} month${c.lag > 1 ? 's' : ''} earlier`} ${c.value >= 0 ? '+' : ''}${c.value.toFixed(2)}`).join(', ')}.
        </p>
      </section>

      <section className="card">
        <h3>Accuracy check on past data</h3>
        <p className="muted">We hid the last {r.backtest.months.length} months, forecast them using the marketing that actually happened, and compared with what really happened.</p>
        <div className="grid2">
          <table>
            <thead><tr><th>Approach</th><th className="num">Average miss</th></tr></thead>
            <tbody>
              {r.backtest.series.map((s) => (
                <tr key={s.key}><td>{s.label}</td><td className="num">{s.miss_pct.toFixed(1)}% <span className="muted">({money(s.miss_abs)})</span></td></tr>
              ))}
            </tbody>
          </table>
          <AccuracyChart r={r} />
        </div>
      </section>

      <section className="card">
        <h3>MRR for each budget move</h3>
        <p className="muted">Each move sets marketing to last quarter's level × the multiplier for all 6 months. The shaded area is the likely range for "Hold".</p>
        <ScenarioChart r={r} />
        <table>
          <thead><tr><th>Move</th><th className="num">Marketing / month</th><th className="num">MRR in month {f[f.length - 1]}</th><th className="num">Likely range</th>{r.scenarios[0].mrr_answer_key && <th className="num">Answer key</th>}</tr></thead>
          <tbody>
            {r.scenarios.map((s) => (
              <tr key={s.move} className={s.move === rec.move ? 'chosen' : ''}>
                <td>{s.label}</td><td className="num">{money(s.marketing)}</td>
                <td className="num">{money(s.mrr.forecast.at(-1)!)}</td>
                <td className="num muted">{money(s.mrr.likely_low.at(-1)!)} – {money(s.mrr.likely_high.at(-1)!)}</td>
                {s.mrr_answer_key && <td className="num">{money(s.mrr_answer_key.at(-1)!)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h3>Next quarter: score, growth and runway</h3>
        <p className="muted">
          Growth = (next quarter revenue + the move's extra revenue the quarter after, vs hold) ÷ last quarter revenue − 1.
          Runway = cash ÷ average net burn of the last 3 months (lowest in the quarter, no fundraising).
          Score = the team's score (growth, runway, bonuses and penalties), averaged over the likely range. Highest wins.
        </p>
        <div className="grid2">
          <table>
            <thead><tr><th>Move</th><th className="num">Score</th><th className="num">Growth</th><th className="num">Runway</th><th>Growth ≥ {pct(r.targets.growth, 0)}</th><th>Runway ≥ {r.targets.min_runway_months}</th></tr></thead>
            <tbody>
              {r.scenarios.map((s) => (
                <tr key={s.move} className={s.move === rec.move ? 'chosen' : ''}>
                  <td>{s.label}</td><td className="num">{s.next_quarter.expected_score?.toFixed(1) ?? '—'}</td><td className="num">{pct(s.next_quarter.growth)}</td>
                  <td className="num">{s.next_quarter.runway_months === null ? '∞' : s.next_quarter.runway_months.toFixed(1)}</td>
                  <td><Yes ok={s.next_quarter.meets_growth} /></td><td><Yes ok={s.next_quarter.meets_runway} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <DecisionChart r={r} />
        </div>
      </section>

      <section className="card">
        <h3>Things to keep in mind</h3>
        <ul>{r.caveats.map((c) => <li key={c}>{c}</li>)}</ul>
      </section>

      <div className="actions">
        <button onClick={() => downloadCsv(r)}>Download forecast (CSV)</button>
        <button className="secondary" onClick={onReset}>Upload another file</button>
      </div>
    </div>
  )
}
