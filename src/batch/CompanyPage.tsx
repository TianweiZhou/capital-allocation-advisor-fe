import { useEffect, useRef, useState } from 'react'
import { money, pct, shortMoney } from '../format'
import { ACTION, companyHref, MOVE_COLOR, MOVE_KEYS, MOVE_LABEL, type BatchCompany, type MoveKey } from './types'
import { prefersReducedMotion } from './motion'
import { gsap, useGSAP } from './smooth'
import ZoomChart from './ZoomChart'

const sum3 = (v: number[]) => v.slice(0, 3).reduce((a, b) => a + b, 0)
const under12 = (m: number | null) => m !== null && m < 12
const runwayText = (m: number | null, d = 0) => (m === null ? 'Not burning cash' : `${m.toFixed(d)} months`)

interface Props {
  c: BatchCompany
  prev: BatchCompany | null
  next: BatchCompany | null
}

/** One company: the recommendation, a zoomable forecast of all five moves, and the five moves side by side. */
export default function CompanyPage({ c, prev, next }: Props) {
  const rec = c.recommendation.move
  const [focus, setFocus] = useState<MoveKey>(rec)
  const [hover, setHover] = useState<MoveKey | null>(null)
  useEffect(() => { setFocus(rec); setHover(null) }, [c.company_id, rec])

  // entrance: headline, flag, key numbers, then the cards; table rows step in when the table scrolls into view
  const root = useRef<HTMLDivElement | null>(null)
  useGSAP(() => {
    if (prefersReducedMotion()) return
    const up = { autoAlpha: 0, y: 18, ease: 'power3.out' }
    gsap.timeline()
      .from('.cp-nav', { autoAlpha: 0, duration: 0.4 })
      .from('.cp-head > *', { ...up, duration: 0.6, stagger: 0.08 }, 0.05)
      .from('.cp-flag', { ...up, duration: 0.55 }, 0.3)
      .from('.cp-facts > div', { ...up, duration: 0.55, stagger: 0.08 }, 0.35)
      .from('.cp-card', { ...up, y: 28, duration: 0.7, stagger: 0.12 }, 0.45)
    gsap.from('.cp-table tbody tr', {
      autoAlpha: 0, x: -14, duration: 0.45, ease: 'power2.out', stagger: 0.07,
      scrollTrigger: { trigger: '.cp-table', start: 'top 85%', once: true },
    })
  }, { scope: root, dependencies: [c.company_id], revertOnUpdate: true })

  const m = c.moves[rec]
  const hold = c.moves.hold
  const delta = sum3(m.marketing) - sum3(hold.marketing)
  const ranked = MOVE_KEYS.slice().sort((a, b) => c.moves[b].expected_score - c.moves[a].expected_score)
  const best = c.moves[ranked[0]].expected_score
  // close call: the top two moves score within the near-tie margin, so the CFO should weigh them
  const close = c.recommendation.confidence === 'low'
  const runnerUp = ranked.find((k) => k !== rec) ?? ranked[1]
  const key = c.answer_key
  const s = c.snapshot

  return (
    <div className="cp" key={c.company_id} ref={root}>
      <nav className="cp-nav" aria-label="Companies">
        <a href="#/pitch" className="cp-back">← All companies</a>
        <span className="cp-step">
          {prev && <a href={companyHref(prev.company_id)} aria-label={`Previous: company ${prev.company_id}`}>‹ {prev.company_id}</a>}
          {next && <a href={companyHref(next.company_id)} aria-label={`Next: company ${next.company_id}`}>{next.company_id} ›</a>}
        </span>
      </nav>

      <header className="cp-head">
        <p className="p-detail-id">Company {c.company_id}</p>
        <h1 style={{ color: MOVE_COLOR[rec] }}>{ACTION[rec]}</h1>
        <p className="cp-today">Today: MRR {money(s.last_mrr)} · cash {money(s.cash)} · runway {runwayText(s.current_runway_months)}
          {' '}· marketing {money(s.last_marketing)} a month</p>
      </header>

      {close && (
        <aside className="cp-flag" role="note">
          <span className="cp-flag-icon" aria-hidden="true">⚑</span>
          <div>
            <b>Close call: worth a CFO decision</b>
            <p>{MOVE_LABEL[rec]} and {MOVE_LABEL[runnerUp]} score almost the same
              ({c.moves[rec].expected_score.toFixed(1)} vs {c.moves[runnerUp].expected_score.toFixed(1)}, a gap of
              {' '}{(c.moves[rec].expected_score - c.moves[runnerUp].expected_score).toFixed(1)} points). Pacemaker recommends
              {' '}{MOVE_LABEL[rec]}, but {MOVE_LABEL[runnerUp]} is nearly as good. Compare the two below before deciding.</p>
          </div>
        </aside>
      )}

      <dl className="p-facts cp-facts">
        <div><dt>Likely growth next quarter</dt><dd>{pct(m.growth)}</dd><small>{pct(hold.growth)} if nothing changes</small></div>
        <div><dt>Lowest runway next quarter</dt><dd className={under12(m.runway_months) ? 'p-warn' : ''}>{runwayText(m.runway_months)}</dd>
          <small>{under12(hold.runway_months) && !under12(m.runway_months) ? 'Back above 12 months' : under12(m.runway_months) ? 'Below 12 months' : 'Above 12 months'}</small></div>
        <div><dt>Marketing next quarter</dt><dd>{delta === 0 ? 'No change' : `${delta > 0 ? '+' : '−'}${money(Math.abs(delta))}`}</dd><small>vs the current plan</small></div>
      </dl>

      <section className="cp-card">
        <h2>Monthly revenue (MRR) under each move</h2>
        <ZoomChart c={c} focus={focus} hover={hover} onFocus={setFocus} />
      </section>

      <section className="cp-card">
        <h2>All five moves</h2>
        <p className="cp-sub">Each move is scored on growth and runway over the low, middle and high forecasts. The highest score wins.
          Click a row to show its likely range on the chart.</p>
        <div className="cp-table-wrap">
          <table className="cp-table">
            <thead>
              <tr>
                <th>Move</th>
                <th className="num">Score</th>
                <th className="num">Growth next quarter</th>
                <th className="num">Lowest runway</th>
                <th className="num">Marketing next quarter</th>
                <th className="num">MRR in 6 months<br /><span>likely (range)</span></th>
              </tr>
            </thead>
            <tbody>
              {MOVE_KEYS.slice().reverse().map((k) => {
                const v = c.moves[k]
                const gap = v.expected_score - best
                const mk = sum3(v.marketing)
                const dm = mk - sum3(hold.marketing)
                return (
                  <tr key={k} className={`${k === rec ? 'rec' : ''}${focus === k ? ' on' : ''}`} tabIndex={0}
                    onClick={() => setFocus(k)} onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(k)} onBlur={() => setHover(null)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFocus(k) } }}>
                    <td>
                      <span className="p-swatch" style={{ background: MOVE_COLOR[k] }} />
                      <b>{MOVE_LABEL[k]}</b>
                      {k === rec && <span className="cp-tag">Our pick</span>}
                      {close && k === runnerUp && <span className="cp-tag close">Close second</span>}
                      {key?.best_move === k && <span className="cp-tag key">Best (answer key)</span>}
                    </td>
                    <td className="num"><b>{v.expected_score.toFixed(1)}</b>
                      <small>{gap > -0.005 ? 'highest' : `${gap.toFixed(1)} vs top`}</small></td>
                    <td className="num">{pct(v.growth)}{v.meets_growth && <small>meets 15% target</small>}</td>
                    <td className={`num${under12(v.runway_months) ? ' p-warn' : ''}`}>{runwayText(v.runway_months, 1)}
                      {under12(v.runway_months) && <small>below 12 months</small>}</td>
                    <td className="num">{money(mk)}<small>{k === 'hold' ? 'current plan' : `${dm > 0 ? '+' : '−'}${money(Math.abs(dm))}`}</small></td>
                    <td className="num">{money(v.mrr.mid[5])}<small>{shortMoney(v.mrr.low[5])} – {shortMoney(v.mrr.high[5])}</small></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="p-note">Growth counts the revenue that this quarter’s marketing brings in over the following months.
          {key && ` Answer key: ${key.right ? 'our pick is the best move' : `best move is ${MOVE_LABEL[key.best_move]}; our pick scores ${key.regret.toFixed(2)} points lower`}.`}</p>
      </section>
    </div>
  )
}
