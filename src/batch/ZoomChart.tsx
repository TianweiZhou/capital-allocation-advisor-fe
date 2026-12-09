import type { Chart, Plugin } from 'chart.js'
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { Line } from 'react-chartjs-2'
import './charts' // registers the Chart.js parts
import { hexA, money, shortMoney } from '../format'
import { prefersReducedMotion } from './motion'
import { gsap } from './smooth'
import { MOVE_COLOR, MOVE_KEYS, MOVE_LABEL, type BatchCompany, type MoveKey } from './types'

/** Visible x window in months (floats while zooming / panning). */
export interface Win { min: number; max: number }

const MIN_SPAN = 4
const GRAY = '#9ca3af'

function clampWin(w: Win, lo: number, hi: number): Win {
  const span = Math.min(Math.max(w.max - w.min, MIN_SPAN), hi - lo)
  let min = w.min
  if (min < lo) min = lo
  if (min + span > hi) min = hi - span
  return { min, max: min + span }
}

type Pt = { x: number; y: number | null }

/** Intro progress: `draw` reveals the lines left to right, `fan` spreads the five forecasts out from the hold line. */
interface Intro { draw: number; fan: number }

// Light band behind the forecast months (from month `start`), the intro's left-to-right reveal, and a vertical
// line at the hovered month.
const makeOverlay = (start: number, intro: { current: Intro }): Plugin<'line'> => ({
  id: 'pmOverlay',
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea: a, scales: { x } } = chart
    const px = Math.max(a.left, x.getPixelForValue(start))
    if (px < a.right) {
      ctx.save()
      ctx.fillStyle = 'rgba(120,130,150,0.07)'
      ctx.fillRect(px, a.top, a.right - px, a.bottom - a.top)
      ctx.fillStyle = 'rgba(100,110,130,0.9)'
      ctx.font = '600 11px system-ui, sans-serif'
      ctx.textAlign = 'left'
      if (a.right - px > 60) ctx.fillText('Forecast', px + 8, a.top + 14)
      ctx.restore()
    }
    ctx.save() // restored in afterDatasetsDraw
    if (intro.current.draw < 1) {
      ctx.beginPath()
      ctx.rect(a.left - 4, a.top - 8, (a.right - a.left + 8) * intro.current.draw, a.bottom - a.top + 16)
      ctx.clip()
    }
  },
  afterDatasetsDraw(chart) {
    chart.ctx.restore()
    const act = chart.tooltip?.getActiveElements()
    if (!act?.length) return
    const { ctx, chartArea: a } = chart
    const x = act[0].element.x
    ctx.save()
    ctx.strokeStyle = 'rgba(100,110,130,0.6)'
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(x, a.top)
    ctx.lineTo(x, a.bottom)
    ctx.stroke()
    ctx.restore()
  },
})

interface Props {
  c: BatchCompany
  focus: MoveKey              // move whose likely range is shaded
  hover?: MoveKey | null      // move to highlight (others fade)
  onFocus: (k: MoveKey) => void
  height?: number
}

/** MRR history + all five forecasts, zoomable along the time axis like a stock chart. */
export default function ZoomChart({ c, focus, hover = null, onFocus, height = 380 }: Props) {
  const lo = c.history.months[0]
  const lastActual = c.history.months[c.history.months.length - 1]
  const hi = c.forecast_months[c.forecast_months.length - 1]
  const ranges = useMemo<[string, string, Win][]>(() => [
    ['Forecast', 'The next 6 months', { min: lastActual, max: hi }],
    ['1Y', 'Last 12 months and the forecast', { min: Math.max(lo, hi - 18), max: hi }],
    ['2Y', 'Last 24 months and the forecast', { min: Math.max(lo, hi - 30), max: hi }],
    ['All', 'All months', { min: lo, max: hi }],
  ], [lo, lastActual, hi])
  const [win, setWin] = useState<Win>(ranges[1][2])
  const winRef = useRef(win)
  winRef.current = win
  const tween = useRef<gsap.core.Tween | null>(null)
  const [target, setTarget] = useState<string | null>(null) // range button being animated to
  const stop = () => { tween.current?.kill(); tween.current = null; setTarget(null) }
  const set = (w: Win) => { stop(); setWin(clampWin(w, lo, hi)) }
  // range buttons glide to the new window instead of jumping
  const glideTo = (label: string, r: Win) => {
    stop()
    if (prefersReducedMotion()) { setWin(r); return }
    const p = { ...winRef.current }
    setTarget(label)
    tween.current = gsap.to(p, {
      min: r.min, max: r.max, duration: 0.75, ease: 'power3.inOut',
      onUpdate: () => setWin({ min: p.min, max: p.max }),
      onComplete: () => { tween.current = null; setTarget(null) },
    })
  }
  const chartRef = useRef<Chart<'line', Pt[]> | null>(null)
  const [intro, setIntro] = useState<Intro>({ draw: 1, fan: 1 })
  const introRef = useRef(intro)
  introRef.current = intro
  const overlay = useMemo(() => makeOverlay(lastActual, introRef), [lastActual])
  const boxRef = useRef<HTMLDivElement | null>(null)

  // new company: reset the view, then draw the history and fan the five forecasts out from the hold line
  useEffect(() => {
    tween.current?.kill()
    setWin(ranges[1][2])
    if (prefersReducedMotion()) { setIntro({ draw: 1, fan: 1 }); return }
    const p = { draw: 0, fan: 0 }
    setIntro({ ...p })
    const tl = gsap.timeline({ delay: 0.45, onUpdate: () => setIntro({ ...p }) })
      .to(p, { draw: 1, duration: 1.1, ease: 'power2.inOut' })
      .to(p, { fan: 1, duration: 0.9, ease: 'power3.out' }, '-=0.15')
    return () => { tl.kill() }
  }, [c.company_id, ranges])
  useEffect(() => () => { tween.current?.kill() }, [])

  const months = [...c.history.months, ...c.forecast_months]
  const lastMrr = c.history.mrr[c.history.mrr.length - 1]
  const holdMid = c.moves.hold.mrr.mid
  // forecast path; during the intro every path starts on the hold line and spreads to its own values
  const fut = (v: number[]): Pt[] => months.map((m, i) => {
    const j = i - c.history.months.length
    return { x: m, y: m === lastActual ? lastMrr : j >= 0 ? holdMid[j] + (v[j] - holdMid[j]) * intro.fan : null }
  })
  const rec = c.recommendation.move
  const fm = c.moves[focus]

  // wheel: pinch on a trackpad (ctrl + wheel) or ctrl/cmd + scroll zooms around the pointer; sideways scroll pans
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      const ch = chartRef.current
      if (!ch) return
      const w = winRef.current
      const span = w.max - w.min
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        tween.current?.kill()
        const rect = ch.canvas.getBoundingClientRect()
        const at = ch.scales.x.getValueForPixel(e.clientX - rect.left) ?? (w.min + w.max) / 2
        const k = Math.exp(e.deltaY * 0.01)
        const ns = Math.min(Math.max(span * k, MIN_SPAN), hi - lo)
        const t = (at - w.min) / span
        setWin(clampWin({ min: at - t * ns, max: at - t * ns + ns }, lo, hi))
      } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault()
        tween.current?.kill()
        const d = (e.deltaX / ch.chartArea.width) * span
        setWin(clampWin({ min: w.min + d, max: w.max + d }, lo, hi))
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [lo, hi])

  // drag to pan, two fingers to pinch
  const ptrs = useRef(new Map<number, number>())
  const drag = useRef<{ x0: number; d0: number; w0: Win } | null>(null)
  const restart = () => {
    const xs = [...ptrs.current.values()]
    drag.current = xs.length ? { x0: (xs[0] + (xs[1] ?? xs[0])) / 2, d0: Math.abs((xs[1] ?? xs[0]) - xs[0]), w0: winRef.current } : null
  }
  const onDown = (e: RPointerEvent) => {
    stop()
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    ptrs.current.set(e.pointerId, e.clientX)
    restart()
  }
  const onMove = (e: RPointerEvent) => {
    if (!ptrs.current.has(e.pointerId) || !drag.current || !chartRef.current) return
    ptrs.current.set(e.pointerId, e.clientX)
    const ch = chartRef.current
    const { x0, d0, w0 } = drag.current
    const span0 = w0.max - w0.min
    const perPx = span0 / ch.chartArea.width
    const xs = [...ptrs.current.values()]
    if (xs.length >= 2 && d0 > 10) {
      const mid = (xs[0] + xs[1]) / 2
      const ns = span0 * (d0 / Math.max(Math.abs(xs[1] - xs[0]), 10))
      const rect = ch.canvas.getBoundingClientRect()
      const at = w0.min + (x0 - rect.left - ch.chartArea.left) * perPx
      const t = (at - w0.min) / span0
      const shift = (mid - x0) * perPx
      set({ min: at - t * ns - shift, max: at - t * ns - shift + ns })
    } else {
      const d = (x0 - e.clientX) * perPx
      set({ min: w0.min + d, max: w0.max + d })
    }
  }
  const onUp = (e: RPointerEvent) => { ptrs.current.delete(e.pointerId); restart() }

  const full = win.max - win.min >= hi - lo - 0.01
  const active = target ?? ranges.find(([, , r]) => Math.abs(r.min - win.min) < 0.01 && Math.abs(r.max - win.max) < 0.01)?.[0]
  const line = (k: MoveKey) => {
    const dim = hover !== null && hover !== k
    const strong = hover === k || (hover === null && k === focus)
    return {
      label: k === rec ? `${MOVE_LABEL[k]} (recommended)` : MOVE_LABEL[k],
      data: fut(c.moves[k].mrr.mid),
      borderColor: dim ? hexA(MOVE_COLOR[k], 0.25) : MOVE_COLOR[k],
      borderWidth: strong ? 3.2 : 1.8,
      borderDash: k === 'hold' ? [6, 4] : [],
      pointRadius: 0, pointHoverRadius: 4, pointBackgroundColor: MOVE_COLOR[k],
    }
  }

  return (
    <div className="zc">
      <div className="zc-bar">
        <div className="zc-ranges" role="group" aria-label="Time range">
          {ranges.map(([label, title, r]) => (
            <button key={label} type="button" title={title} aria-pressed={active === label} className={active === label ? 'on' : ''}
              onClick={() => glideTo(label, r)}>{label}</button>
          ))}
        </div>
        <div className="zc-keys" role="group" aria-label="Show the likely range of">
          {MOVE_KEYS.map((k) => (
            <button key={k} type="button" aria-pressed={focus === k} className={focus === k ? 'on' : ''} onClick={() => onFocus(k)}
              style={{ '--k': MOVE_COLOR[k] } as React.CSSProperties}>
              <span className={k === 'hold' ? 'dash' : ''} />{MOVE_LABEL[k]}{k === rec && <em>pick</em>}
            </button>
          ))}
        </div>
      </div>

      <div ref={boxRef} className={`zc-plot${full ? '' : ' pannable'}`} style={{ height }} data-lenis-prevent-horizontal
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <Line
          ref={chartRef}
          plugins={[overlay]}
          options={{
            responsive: true, maintainAspectRatio: false, animation: false, parsing: false, normalized: true,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { display: false },
              tooltip: {
                filter: (i) => !String(i.dataset.label).startsWith('_') && i.parsed.y !== null,
                itemSort: (a, b) => (b.parsed.y ?? 0) - (a.parsed.y ?? 0),
                callbacks: {
                  title: (items) => `Month ${items[0]?.parsed.x}`,
                  label: (i) => `${i.dataset.label}: ${money(i.parsed.y ?? 0)}`,
                },
              },
            },
            scales: {
              x: {
                type: 'linear', min: win.min, max: win.max,
                // ticks on whole months only, at most ~12 of them, whatever the (fractional) window
                afterBuildTicks: (scale) => {
                  const a = Math.ceil(scale.min), b = Math.floor(scale.max)
                  const step = Math.max(1, Math.ceil((b - a) / 12))
                  scale.ticks = []
                  for (let m = a; m <= b; m += step) scale.ticks.push({ value: m })
                },
                ticks: { autoSkip: false, maxRotation: 0, callback: (v) => `M${v}` },
                grid: { color: 'rgba(120,130,150,0.12)' },
              },
              y: { grace: '8%', ticks: { callback: (v) => shortMoney(Number(v)) }, grid: { color: 'rgba(120,130,150,0.12)' } },
            },
          }}
          data={{
            datasets: [
              { label: 'Actual MRR', data: months.map((m, i) => ({ x: m, y: i < c.history.mrr.length ? c.history.mrr[i] : null })),
                borderColor: GRAY, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 4, pointBackgroundColor: GRAY },
              { label: '_low', data: fut(fm.mrr.low), borderColor: 'transparent', pointRadius: 0, pointHoverRadius: 0, fill: false },
              { label: '_high', data: fut(fm.mrr.high), borderColor: 'transparent', pointRadius: 0, pointHoverRadius: 0,
                backgroundColor: hexA(MOVE_COLOR[focus], 0.15 * intro.fan), fill: '-1' },
              ...MOVE_KEYS.filter((k) => k !== focus && k !== hover).map(line),
              ...MOVE_KEYS.filter((k) => k === focus || k === hover).map(line),
            ],
          }}
        />
      </div>

      <Navigator c={c} lo={lo} hi={hi} win={win} onChange={set} />
      <p className="zc-hint">Pinch or ⌘-scroll on the chart to zoom, drag to move along, or drag the window in the strip below.
        Shaded: likely range (10–90%) for {MOVE_LABEL[focus]}.</p>
    </div>
  )
}

/** Overview strip with a draggable window, like the range selector under a stock chart. */
function Navigator({ c, lo, hi, win, onChange }: { c: BatchCompany; lo: number; hi: number; win: Win; onChange: (w: Win) => void }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const drag = useRef<{ mode: 'move' | 'l' | 'r'; m0: number; w0: Win } | null>(null)
  const rec = c.moves[c.recommendation.move].mrr.mid
  const pts = [...c.history.months.map((m, i) => [m, c.history.mrr[i]]), ...c.forecast_months.map((m, i) => [m, rec[i]])]
  const ys = pts.map((p) => p[1])
  const yMin = Math.min(...ys), yMax = Math.max(...ys)
  const X = (m: number) => ((m - lo) / (hi - lo)) * 1000
  const Y = (v: number) => 44 - ((v - yMin) / (yMax - yMin || 1)) * 38
  const split = c.history.months.length
  const path = (p: number[][]) => p.map(([m, v], i) => `${i ? 'L' : 'M'}${X(m).toFixed(1)},${Y(v).toFixed(1)}`).join('')
  const monthAt = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect()
    return lo + ((clientX - r.left) / r.width) * (hi - lo)
  }
  const down = (e: RPointerEvent) => {
    e.preventDefault()
    ref.current!.setPointerCapture(e.pointerId)
    const m = monthAt(e.clientX)
    const r = ref.current!.getBoundingClientRect()
    const edge = (8 / r.width) * (hi - lo)
    let mode: 'move' | 'l' | 'r' = 'move'
    if (Math.abs(m - win.min) <= edge) mode = 'l'
    else if (Math.abs(m - win.max) <= edge) mode = 'r'
    else if (m < win.min || m > win.max) {
      const span = win.max - win.min
      const w = { min: m - span / 2, max: m + span / 2 }
      onChange(w)
      drag.current = { mode: 'move', m0: m, w0: clampWin(w, lo, hi) }
      return
    }
    drag.current = { mode, m0: m, w0: win }
  }
  const move = (e: RPointerEvent) => {
    const d = drag.current
    if (!d) return
    const dm = monthAt(e.clientX) - d.m0
    if (d.mode === 'move') onChange({ min: d.w0.min + dm, max: d.w0.max + dm })
    else if (d.mode === 'l') onChange({ min: Math.min(d.w0.min + dm, d.w0.max - MIN_SPAN), max: d.w0.max })
    else onChange({ min: d.w0.min, max: Math.max(d.w0.max + dm, d.w0.min + MIN_SPAN) })
  }
  const up = () => { drag.current = null }
  const left = ((win.min - lo) / (hi - lo)) * 100
  const width = ((win.max - win.min) / (hi - lo)) * 100
  const key = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 3 : 1
    if (e.key === 'ArrowLeft') onChange({ min: win.min - step, max: win.max - step })
    else if (e.key === 'ArrowRight') onChange({ min: win.min + step, max: win.max + step })
    else if (e.key === '+' || e.key === '=') onChange({ min: win.min + step / 2, max: win.max - step / 2 })
    else if (e.key === '-') onChange({ min: win.min - step / 2, max: win.max + step / 2 })
    else return
    e.preventDefault()
  }
  return (
    <div ref={ref} className="zc-nav" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      role="slider" tabIndex={0} aria-label="Visible months" aria-valuemin={lo} aria-valuemax={hi}
      aria-valuenow={Math.round(win.min)} aria-valuetext={`Months ${Math.round(win.min)} to ${Math.round(win.max)}`} onKeyDown={key}>
      <svg viewBox="0 0 1000 48" preserveAspectRatio="none" aria-hidden="true">
        <path d={path(pts.slice(0, split))} className="zc-nav-actual" />
        <path d={path(pts.slice(split - 1))} className="zc-nav-fc" style={{ stroke: MOVE_COLOR[c.recommendation.move] }} />
      </svg>
      <div className="zc-nav-win" style={{ left: `${left}%`, width: `${width}%` }}>
        <span className="zc-nav-h l" /><span className="zc-nav-h r" />
      </div>
      <div className="zc-nav-labels" aria-hidden="true"><span>M{lo}</span><span>M{hi}</span></div>
    </div>
  )
}
