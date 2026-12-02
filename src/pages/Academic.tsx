import { useState } from 'react'
import BatchUpload, { type BatchFiles } from '../batch/BatchUpload'
import { BENCHMARKS, EFFECT_MODELS, type BenchRow } from '../batch/benchmarks'
import { CompanyChart, EffectChart, MoveMixChart } from '../batch/charts'
import CompanyPicker from '../batch/CompanyPicker'
import { downloadCsv, downloadJson } from '../batch/exports'
import { MOVE_KEYS, MOVE_LABEL, type BatchResult } from '../batch/types'
import { pct } from '../format'

interface Props {
  result: BatchResult | null
  busy: boolean
  onRun: (f: BatchFiles) => void
  onLoadSaved: (f: File) => void
  onReset: () => void
}

const f2 = (x: number | null | undefined, d = 2) => (x === null || x === undefined ? '–' : x.toFixed(d))

function BenchTable({ rows, caption }: { rows: BenchRow[]; caption: string }) {
  return (
    <table className="paper-table">
      <caption>{caption}</caption>
      <thead><tr><th>Approach</th><th className="num">Right move</th><th className="num">Avg regret</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name} className={r.ours ? 'ours' : r.note ? 'diag' : ''}>
            <td>{r.name}{r.note && <span className="muted"> ({r.note})</span>}</td>
            <td className="num">{pct(r.right, 0)}</td>
            <td className="num">{r.regret.toFixed(2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Pipeline() {
  const steps = [
    ['1', 'Chronos-2, per company', 'Zero-shot forecast of new MRR if marketing is held. One group per company: new MRR + marketing now, 2 and 3 months earlier. Quantiles 0.1 / 0.5 / 0.9.'],
    ['2', 'Pooled regression, all companies', 'Least squares across companies: extra new MRR per unit of marketing change, by months after spend (0–4).'],
    ['3', 'Scenarios', 'Hold forecast + each move’s effect, for −40%, −20%, hold, +20%, +40%.'],
    ['4', 'Deterministic accounting', 'MRR (churn) → COGS → net burn → cash → runway, from the plan.'],
    ['5', 'Decision', 'Team score on the low / mid / high paths, weighted 30 / 40 / 30. Highest expected score wins.'],
  ]
  return (
    <ol className="pipeline">
      {steps.map(([n, t, d]) => <li key={n}><span>{n}</span><b>{t}</b><p>{d}</p></li>)}
    </ol>
  )
}

export default function Academic({ result, busy, onRun, onLoadSaved, onReset }: Props) {
  const [idx, setIdx] = useState(0)
  const r = result
  const ev = r?.evaluation
  const c = r?.companies[Math.min(idx, (r?.companies.length ?? 1) - 1)]

  return (
    <article className="paper">
      <header className="paper-head">
        <p className="kicker">MMAI 5500 · Group 2 · Pacemaker</p>
        <h1>Choosing next quarter’s marketing move with a zero-shot forecaster and a pooled marketing effect</h1>
        <p className="abstract">
          <b>Question.</b> For each startup, which marketing change (−40%, −20%, hold, +20%, +40%) maximises the team
          score, which rewards quarter-on-quarter growth (bonuses at 12% and 15%) and penalises runway under 12 months?{' '}
          <b>Approach.</b> Chronos-2 forecasts the baseline and its uncertainty; a regression pooled across companies
          supplies the delayed marketing effect; costs, burn and runway are computed, not forecast.
        </p>
      </header>

      <section>
        <h2><span>1</span>Method</h2>
        <Pipeline />
      </section>

      {!r ? (
        <section>
          <h2><span>2</span>Run it on a portfolio</h2>
          <p className="muted">Upload the multi-company files. Add the answer key to score decision quality.</p>
          <BatchUpload busy={busy} withAnswerKey submitLabel="Run the analysis" onSubmit={onRun} onLoadSaved={onLoadSaved} />
        </section>
      ) : (
        <>
          <section>
            <h2><span>2</span>Data and run</h2>
            <div className="stats">
              <div><span>Companies</span><b>{r.summary.companies}</b><small>{Object.keys(r.errors).length} skipped</small></div>
              <div><span>History</span><b>{c?.history.months.length} months</b><small>forecast {c?.forecast_months.length} months</small></div>
              <div><span>Run time</span><b>{r.elapsed_seconds.toFixed(1)} s</b><small>one batched Chronos-2 call, CPU</small></div>
              <div><span>Plan</span><b>{r.method.plan_source === 'uploaded plan' ? 'Uploaded' : 'Projected'}</b><small>{r.method.plan_source}</small></div>
            </div>
          </section>

          <section>
            <h2><span>3</span>Pooled marketing effect</h2>
            <div className="grid2">
              <figure>
                <EffectChart weights={r.method.effect_weights} />
                <figcaption>Figure 1. Effect weights by months after the spend, {r.method.effect_source}.</figcaption>
              </figure>
              <div>
                <p>Most of the effect arrives <b>2–3 months after the spend</b>. With about 30 months per company,
                  a single company’s delay cannot be identified, so the effect is pooled across companies.</p>
                <p className="muted small">Linear, so no saturation. Diminishing returns and per-company delays were
                  tested and did not improve decisions (Table 3).</p>
              </div>
            </div>
          </section>

          <section>
            <h2><span>4</span>Forecast accuracy</h2>
            <p>Backtest inside the history (last 6 months hidden), Chronos-2 with marketing covariates:
              median MRR error <b>{f2(r.summary.median_backtest_miss_pct, 1)}%</b> across companies.</p>
          </section>

          {ev ? (
            <section>
              <h2><span>5</span>Decision quality against the answer key</h2>
              <div className="stats">
                <div><span>Right move</span><b>{pct(ev.right_move, 0)}</b><small>chance: 20%</small></div>
                <div><span>Average regret</span><b>{f2(ev.avg_regret)}</b><small>random move: {f2(ev.random_regret)}</small></div>
                <div><span>Regret under 0.5 points</span><b>{pct(ev.near_zero_regret, 0)}</b><small>of companies</small></div>
                <div><span>Low-confidence picks</span><b>{r.summary.low_confidence}</b><small>top two within {r.method.near_tie} points</small></div>
              </div>
              <p className="muted small">Regret = team-score points lost against the best move. Sensitivity to the
                runway weight: λ=0 {f2(ev.avg_regret_lam0)}, λ=0.5 {f2(ev.avg_regret_lam05)}.</p>
              <div className="grid2">
                <figure>
                  <MoveMixChart ours={ev.chosen_counts} best={ev.best_counts} />
                  <figcaption>Figure 2. Moves chosen vs the answer key’s best move.</figcaption>
                </figure>
                <figure>
                  <table className="confusion">
                    <thead><tr><th>Chosen ↓ / Best →</th>{MOVE_KEYS.map((k) => <th key={k} className="num">{MOVE_LABEL[k]}</th>)}</tr></thead>
                    <tbody>
                      {MOVE_KEYS.map((ch) => (
                        <tr key={ch}><th>{MOVE_LABEL[ch]}</th>
                          {MOVE_KEYS.map((b) => {
                            const v = ev.confusion[ch][b]
                            const a = Math.min(1, v / 40)
                            return <td key={b} className="num" style={{ background: ch === b ? `rgba(31,111,139,${0.15 + a * 0.7})` : v ? `rgba(180,70,43,${0.1 + a * 0.6})` : undefined, color: a > 0.5 ? '#fff' : undefined }}>{v || ''}</td>
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <figcaption>Table 1. Confusion matrix. The diagonal is a right pick; most misses are one step away.</figcaption>
                </figure>
              </div>
            </section>
          ) : (
            <section>
              <h2><span>5</span>Decision quality</h2>
              <p className="muted">Upload the answer key with the data to score this run. On the team’s 200-company
                test set: 75% right move, regret 0.18 (random 5.84).</p>
            </section>
          )}

          <section>
            <h2><span>6</span>Benchmarks under the same decision rule</h2>
            <BenchTable rows={BENCHMARKS} caption="Table 2. Every approach picks the move with the team score, so differences come from the forecast. 200-company test set." />
            <p className="small">With one middle forecast the hybrid and the pooled regression are close (0.69 vs 0.63).
              The gain comes from Chronos-2’s likely range (0.69 → 0.18): the score has cliffs that only a forecast
              distribution can see.</p>
          </section>

          <section>
            <h2><span>7</span>Is the pooled regression too simple?</h2>
            <BenchTable rows={EFFECT_MODELS} caption="Table 3. Marketing-effect variants. Settings chosen on a backtest inside the history; the answer key used only to score." />
            <p className="small">Even the true per-company delay does not reduce regret: the score counts six months
              of revenue, so the timing of the effect inside that window rarely changes the best move.</p>
          </section>

          {c && (
            <section>
              <h2><span>8</span>Company explorer</h2>
              <CompanyPicker companies={r.companies} index={idx} onChange={setIdx} />
              <figure>
                <CompanyChart c={c} />
                <figcaption>Figure 3. Company {c.company_id}: MRR history and the five scenarios (likely range shown for the recommended move).</figcaption>
              </figure>
              <table className="paper-table">
                <thead><tr><th>Move</th><th className="num">Expected score</th><th className="num">Low / mid / high score</th>
                  <th className="num">Growth incl. delayed effect</th><th className="num">Lowest runway</th></tr></thead>
                <tbody>
                  {MOVE_KEYS.map((k) => {
                    const m = c.moves[k]
                    return (
                      <tr key={k} className={k === c.recommendation.move ? 'ours' : ''}>
                        <td>{MOVE_LABEL[k]}{k === c.recommendation.move && ' ✓'}{c.answer_key?.best_move === k && <span className="muted"> (key best)</span>}</td>
                        <td className="num">{f2(m.expected_score)}</td>
                        <td className="num">{m.score_low_mid_high.map((s) => s.toFixed(1)).join(' / ')}</td>
                        <td className="num">{pct(m.growth)}</td>
                        <td className="num">{m.runway_months === null ? '∞' : `${m.runway_months.toFixed(1)} mo`}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p className="small muted">Confidence: {c.recommendation.confidence}
                {c.answer_key && <> · regret of our pick {f2(c.answer_key.regret)}</>}
                {c.backtest_miss_pct !== null && <> · backtest error {f2(c.backtest_miss_pct, 1)}%</>}</p>
            </section>
          )}

          <section>
            <h2><span>9</span>Limitations</h2>
            <ul>
              <li>The marketing effect is an average; per-company response size is not identified (correlation 0.11 with the key).</li>
              <li>Linear effect, no saturation; fitted on synthetic data.</li>
              <li>“Lowest runway” read as months 31–33 to match the key; method choices were compared on the same key, so results are slightly optimistic.</li>
              <li>The likely range is rough (it adds the low or high forecast for every month).</li>
            </ul>
          </section>

          <div className="actions">
            <button type="button" onClick={() => downloadCsv(r)}>Download recommendations (CSV)</button>
            <button type="button" className="secondary" onClick={() => downloadJson(r)}>Save results</button>
            <button type="button" className="secondary" onClick={onReset}>New upload</button>
          </div>
        </>
      )}
    </article>
  )
}
