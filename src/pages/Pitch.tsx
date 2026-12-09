import { useEffect, useMemo, useRef, useState } from 'react'
import BatchUpload, { type BatchFiles } from '../batch/BatchUpload'
import { TEST_SET } from '../batch/benchmarks'
import { CompanyChart } from '../batch/charts'
import CompanyPage from '../batch/CompanyPage'
import { jumpTo, scrollToEl, useReveal, useSmoothScroll } from '../batch/smooth'
import DotField, { type FieldDot } from '../batch/DotField'
import { downloadCsv, downloadJson } from '../batch/exports'
import { useCountUp } from '../batch/motion'
import { ACTION, companyHref, MOVE_COLOR, MOVE_KEYS, MOVE_LABEL, type BatchCompany, type BatchResult, type MoveKey } from '../batch/types'
import { money, pct } from '../format'

interface Props {
  result: BatchResult | null
  companyId?: string | null
  busy: boolean
  onRun: (f: BatchFiles) => void
  onLoadSaved: (f: File) => void
  onReset: () => void
}

const side = (k: MoveKey) => (k.startsWith('minus') ? 'cut' : k === 'hold' ? 'hold' : 'grow')
const sum3 = (v: number[]) => v.slice(0, 3).reduce((a, b) => a + b, 0)
const under12 = (m: number | null) => m !== null && m < 12

type Filter = 'all' | 'grow' | 'hold' | 'cut' | 'alert'
type Sort = 'id' | 'growth' | 'runway'
const FILTERS: [Filter, string][] = [['all', 'All'], ['grow', 'Raise'], ['hold', 'Hold'], ['cut', 'Cut'],
  ['alert', 'Runway under 12 months today']]

// Landing illustration only (not data): a plausible spread of 150 companies across the five moves.
const DEMO: FieldDot[] = Array.from({ length: 150 }, (_, i) => {
  const cut = [0, 30, 48, 77, 97, 150]
  const li = cut.findIndex((c, j) => i >= c && i < cut[j + 1])
  return { id: `demo${i}`, move: MOVE_KEYS[li], rank: i }
})

function passes(c: BatchCompany, f: Filter) {
  if (f === 'alert') return under12(c.moves.hold.runway_months)
  return f === 'all' || side(c.recommendation.move) === f
}

function Detail({ c }: { c: BatchCompany }) {
  const k = c.recommendation.move
  const m = c.moves[k]
  const hold = c.moves.hold
  const delta = sum3(m.marketing) - sum3(hold.marketing)
  const runway = m.runway_months === null ? 'Not burning cash' : `${m.runway_months.toFixed(0)} months`
  return (
    <div className="p-detail" key={c.company_id}>
      <p className="p-detail-id">Company {c.company_id}</p>
      <h3 style={{ color: MOVE_COLOR[k] }}>{ACTION[k]}</h3>
      <dl className="p-facts">
        <div><dt>Likely growth next quarter</dt><dd>{pct(m.growth)}</dd><small>{pct(hold.growth)} if nothing changes</small></div>
        <div><dt>Lowest runway next quarter</dt><dd className={under12(m.runway_months) ? 'p-warn' : ''}>{runway}</dd>
          <small>{under12(hold.runway_months) && !under12(m.runway_months) ? 'Back above 12 months' : under12(m.runway_months) ? 'Below 12 months' : 'Above 12 months'}</small></div>
        <div><dt>Marketing next quarter</dt><dd>{delta === 0 ? 'No change' : `${delta > 0 ? '+' : '−'}${money(Math.abs(delta))}`}</dd><small>vs the current plan</small></div>
      </dl>
      <CompanyChart c={c} focus height={250} />
      <p className="p-note">Growth counts the revenue that this quarter’s marketing brings in over the following months.</p>
      <a className="p-btn p-open" href={companyHref(c.company_id)}>Compare all five moves →</a>
    </div>
  )
}

function Results({ r, onReset }: { r: BatchResult; onReset: () => void }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('id')
  const [sel, setSel] = useState<string | null>(null)
  const s = r.summary
  const n = (k: 'cut' | 'hold' | 'grow') => MOVE_KEYS.filter((m) => side(m) === k).reduce((a, m) => a + s.move_counts[m], 0)
  const grow = useCountUp(n('grow'), 1200, 500)
  const hold = useCountUp(n('hold'), 1200, 600)
  const cut = useCountUp(n('cut'), 1200, 700)
  const riskHold = useCountUp(s.runway_risk_if_hold, 1200, 900)
  const riskRec = useCountUp(s.runway_risk_recommended, 1200, 1100)
  const byId = useMemo(() => new Map(r.companies.map((c) => [c.company_id, c])), [r])

  const dots = useMemo<FieldDot[]>(() => r.companies.map((c) => ({
    id: c.company_id, move: c.recommendation.move,
    risk: under12(c.moves[c.recommendation.move].runway_months), rank: -c.moves[c.recommendation.move].expected_score,
  })), [r])

  const rows = useMemo(() => {
    const list = r.companies.filter((c) => passes(c, filter))
    const rec = (c: BatchCompany) => c.moves[c.recommendation.move]
    if (sort === 'growth') list.sort((a, b) => rec(b).growth - rec(a).growth)
    if (sort === 'runway') list.sort((a, b) => (rec(a).runway_months ?? 1e9) - (rec(b).runway_months ?? 1e9))
    return list
  }, [r, filter, sort])
  const chosen = (sel && byId.get(sel)) || rows[0] || r.companies[0]
  const ev = r.evaluation

  return (
    <>
      <section className="p-band p-result-head">
        <h1 className="p-reveal">{s.companies} companies, sorted in {r.elapsed_seconds.toFixed(1)} seconds.</h1>
        <p className="p-sentence p-reveal">
          <b>{grow}</b> should raise marketing, <b>{hold}</b> should hold and <b>{cut}</b> should cut to protect cash.
          On today’s plan, <b>{riskHold}</b> companies drop below 12 months of runway next quarter. On ours, <b>{riskRec}</b>.
        </p>
      </section>

      <section className="p-band p-field-band p-reveal">
        <div className="p-filters" role="group" aria-label="Show companies">
          {FILTERS.map(([f, label]) => (
            <button key={f} type="button" aria-pressed={filter === f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{label}</button>
          ))}
        </div>
        <DotField
          key={r.companies.length + ':' + r.elapsed_seconds}
          dots={dots}
          selected={chosen?.company_id}
          dimmed={(d) => !passes(byId.get(d.id)!, filter)}
          onSelect={setSel}
          laneLabel={(k) => MOVE_LABEL[k]}
          ariaLabel={`${s.companies} companies grouped by recommended move`}
          aspect={0.26}
        />
        <p className="p-legend"><span className="ring" /> Under 12 months of runway even on our plan. Click a dot to see that company.</p>
      </section>

      <section className="p-band p-work p-reveal">
        <div className="p-list" data-lenis-prevent>
          <table>
            <thead>
              <tr>
                <th><button type="button" onClick={() => setSort('id')} aria-pressed={sort === 'id'}>Company</button></th>
                <th>Move</th>
                <th className="num"><button type="button" onClick={() => setSort('growth')} aria-pressed={sort === 'growth'}>Growth</button></th>
                <th className="num"><button type="button" onClick={() => setSort('runway')} aria-pressed={sort === 'runway'}>Runway</button></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const k = c.recommendation.move
                const m = c.moves[k]
                return (
                  <tr key={c.company_id} className={chosen?.company_id === c.company_id ? 'on' : ''}
                    tabIndex={0} onClick={() => setSel(c.company_id)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(c.company_id) } }}>
                    <td><a className="p-idlink" href={companyHref(c.company_id)} onClick={(e) => e.stopPropagation()}>{c.company_id}</a></td>
                    <td><span className="p-swatch" style={{ background: MOVE_COLOR[k] }} />{MOVE_LABEL[k]}</td>
                    <td className="num">{pct(m.growth)}</td>
                    <td className={`num${under12(m.runway_months) ? ' p-warn' : ''}`}>{m.runway_months === null ? '∞' : `${m.runway_months.toFixed(0)} mo`}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {rows.length === 0 && <p className="p-empty">No companies match this filter. Choose All to see every company.</p>}
        </div>
        <div className="p-panel">{chosen && <Detail c={chosen} />}</div>
      </section>

      <section className="p-band p-trust p-reveal">
        <p>
          {ev
            ? <>Checked against this upload’s answer key, Pacemaker picked the best move for <b>{pct(ev.right_move, 0)}</b> of
              companies, where guessing gets 20%. A wrong pick cost {ev.avg_regret.toFixed(2)} score points on average, against {ev.random_regret.toFixed(1)} for a random move.</>
            : <>On a {TEST_SET.companies}-company test, Pacemaker picked the best move for <b>{pct(TEST_SET.right, 0)}</b> of companies,
              where guessing gets 20%. A wrong pick cost {TEST_SET.regret} score points on average, against {TEST_SET.random} for a random move.</>}
        </p>
        <div className="p-actions">
          <button type="button" className="p-btn" onClick={() => downloadCsv(r)}>Download the plan (CSV)</button>
          <button type="button" className="p-btn ghost" onClick={() => downloadJson(r)}>Save results</button>
          <button type="button" className="p-btn ghost" onClick={onReset}>New upload</button>
        </div>
      </section>
    </>
  )
}

function Landing({ busy, onRun, onLoadSaved }: Omit<Props, 'result' | 'onReset'>) {
  return (
    <>
      <section className="p-band p-hero">
        <div className="p-hero-copy">
          <h1 className="p-reveal">Know which startups to push, and which to protect.</h1>
          <p className="p-lede p-reveal">Upload your portfolio. Pacemaker forecasts each company’s revenue, cash and runway under five
            marketing budgets and recommends one for next quarter.</p>
          <div className="p-actions p-reveal">
            <a className="p-btn" href="#upload" onClick={(e) => { e.preventDefault(); scrollToEl(document.getElementById('upload')) }}>Upload a portfolio</a>
            <span className="p-aside">About 3 seconds for 200 companies.</span>
          </div>
        </div>
        <figure className="p-hero-figure p-reveal">
          <DotField dots={DEMO} laneLabel={(k) => MOVE_LABEL[k]} ariaLabel="Illustration of companies grouped by recommended move" />
          <figcaption>Illustration. Each dot is a company, grouped by the marketing move it should make.</figcaption>
        </figure>
      </section>

      <section className="p-band p-proof">
        <p className="p-reveal"><b>{pct(TEST_SET.right, 0)} right.</b> Best move picked for three in four companies on a 200-company test, where guessing gets one in five.</p>
        <p className="p-reveal"><b>No training on your data.</b> Revenue forecasts come from Chronos-2, a pre-trained forecasting model.</p>
        <p className="p-reveal"><b>Cash is calculated, not guessed.</b> Costs, burn and runway follow from the forecast and your plan.</p>
      </section>

      <section className="p-band p-upload" id="upload">
        <h2 className="p-reveal">Upload your portfolio</h2>
        <p className="p-lede small p-reveal">One CSV with every company’s monthly history. Add next quarter’s plan if you have one.</p>
        <div className="p-reveal"><BatchUpload busy={busy} submitLabel="Analyse portfolio" onSubmit={onRun} onLoadSaved={onLoadSaved} /></div>
      </section>

      <section className="p-band p-how">
        <h2 className="p-reveal">How it works</h2>
        <ol>
          <li className="p-reveal"><b>Forecast each company.</b> A pre-trained model forecasts new revenue if marketing stays as planned, with a likely range.</li>
          <li className="p-reveal"><b>Learn from the whole portfolio.</b> How much marketing adds, and how many months later, is measured across all your companies.</li>
          <li className="p-reveal"><b>Score five budgets.</b> Each option is scored on growth and runway. The best one is recommended, and close calls are flagged.</li>
        </ol>
      </section>
    </>
  )
}

function CompanyView({ r, id }: { r: BatchResult; id: string }) {
  const i = r.companies.findIndex((c) => c.company_id === id)
  if (i < 0) return <p className="p-empty cp-missing">There is no company {id} in these results. <a href="#/pitch">Back to all companies</a></p>
  return <CompanyPage c={r.companies[i]} prev={r.companies[i - 1] ?? null} next={r.companies[i + 1] ?? null} />
}

export default function Pitch(props: Props) {
  const { result, companyId = null } = props
  // keep the list (filters, selection) mounted under the company page, and come back to the same scroll position
  const root = useRef<HTMLDivElement | null>(null)
  useSmoothScroll()
  useReveal(root, [!!result])
  const listY = useRef(0)
  const onList = useRef(!companyId)
  useEffect(() => {
    const on = () => { if (onList.current) listY.current = window.scrollY }
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => {
    onList.current = false
    if (companyId) { jumpTo(0); return }
    const y = listY.current
    const id = requestAnimationFrame(() => { jumpTo(y); onList.current = true })
    return () => cancelAnimationFrame(id)
  }, [companyId])
  if (!result) {
    return (
      <div className="pitch" ref={root}>
        {companyId && <p className="p-empty cp-missing">Upload a portfolio or load saved results first to see company {companyId}.</p>}
        <Landing {...props} />
      </div>
    )
  }
  return (
    <div className="pitch" ref={root}>
      <div hidden={!!companyId}><Results r={result} onReset={props.onReset} /></div>
      {companyId && <CompanyView r={result} id={companyId} />}
    </div>
  )
}
