import {
  BarElement, CategoryScale, Chart as ChartJS, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip,
} from 'chart.js'
import { Bar, Line } from 'react-chartjs-2'
import { money } from '../format'
import { MOVE_COLOR, MOVE_KEYS, MOVE_LABEL, type BatchCompany, type MoveKey } from './types'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Filler, Legend, Tooltip)

const GRAY = '#9ca3af'
const hexA = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`
}
const shortMoney = (v: number) => (Math.abs(v) >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1e3)}k`)

/** MRR history + forecast. focus: recommended move and hold only (pitch); otherwise all five moves. */
export function CompanyChart({ c, focus = false, height = 320 }: { c: BatchCompany; focus?: boolean; height?: number }) {
  const start = Math.max(0, c.history.months.length - 12)
  const hm = c.history.months.slice(start)
  const labels = [...hm, ...c.forecast_months].map((m) => `M${m}`)
  const nh = hm.length
  // forecasts start from the last actual month so the lines join the history
  const last = c.history.mrr[c.history.mrr.length - 1]
  const pad = (v: number[]) => [...Array(nh - 1).fill(null), last, ...v]
  const rec = c.recommendation.move
  const shown: MoveKey[] = focus ? (rec === 'hold' ? ['hold'] : ['hold', rec]) : MOVE_KEYS
  const rm = c.moves[rec]
  return (
    <div className="chart" style={{ height }}>
      <Line
        options={{
          responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { labels: { boxWidth: 12, font: { size: 11 }, filter: (i) => !i.text.startsWith('_') } },
            tooltip: {
              filter: (i) => !String(i.dataset.label).startsWith('_'),
              callbacks: { label: (i) => (i.parsed.y === null ? '' : `${i.dataset.label}: ${money(i.parsed.y)}`) },
            },
          },
          scales: { y: { ticks: { callback: (v) => shortMoney(Number(v)) } } },
        }}
        data={{
          labels,
          datasets: [
            { label: 'Actual MRR', data: [...c.history.mrr.slice(start), ...c.forecast_months.map(() => null)],
              borderColor: GRAY, borderWidth: 2.5, pointRadius: 0 },
            { label: '_low', data: pad(rm.mrr.low), borderColor: 'transparent', pointRadius: 0, fill: false },
            { label: `Likely range (${MOVE_LABEL[rec]})`, data: pad(rm.mrr.high), borderColor: 'transparent',
              backgroundColor: hexA(MOVE_COLOR[rec], 0.16), pointRadius: 0, fill: '-1' },
            ...shown.map((k) => ({
              label: k === rec ? `${MOVE_LABEL[k]} (recommended)` : MOVE_LABEL[k],
              data: pad(c.moves[k].mrr.mid), borderColor: MOVE_COLOR[k], pointRadius: 0,
              borderWidth: k === rec ? 3 : 1.5, borderDash: k === 'hold' && k !== rec ? [6, 4] : [],
            })),
          ],
        }}
      />
    </div>
  )
}

/** Pooled marketing effect: extra new MRR by months after the spend. */
export function EffectChart({ weights }: { weights: number[] }) {
  return (
    <div className="chart" style={{ height: 230 }}>
      <Bar
        options={{
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: (i) => `weight ${Number(i.parsed.y).toFixed(3)}` } } },
          scales: {
            x: { title: { display: true, text: 'Months after the spend' } },
            y: { title: { display: true, text: 'Effect weight' }, beginAtZero: true },
          },
        }}
        data={{
          labels: weights.map((_, k) => (k === 0 ? 'same month' : `+${k}`)),
          datasets: [{ data: weights, backgroundColor: weights.map((w) => (w === Math.max(...weights) ? '#1f6f8b' : '#8fb3c4')) }],
        }}
      />
    </div>
  )
}

/** How often each move is chosen (ours vs the answer key's best). */
export function MoveMixChart({ ours, best }: { ours: Record<MoveKey, number>; best?: Record<MoveKey, number> }) {
  return (
    <div className="chart" style={{ height: 240 }}>
      <Bar
        options={{
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { labels: { boxWidth: 12, font: { size: 11 } } } },
          scales: { y: { beginAtZero: true, title: { display: true, text: 'Companies' } } },
        }}
        data={{
          labels: MOVE_KEYS.map((k) => MOVE_LABEL[k]),
          datasets: [
            { label: 'Our recommendation', data: MOVE_KEYS.map((k) => ours[k]), backgroundColor: MOVE_KEYS.map((k) => MOVE_COLOR[k]) },
            ...(best ? [{ label: "Best move (answer key)", data: MOVE_KEYS.map((k) => best[k]), backgroundColor: '#cbd5e1' }] : []),
          ],
        }}
      />
    </div>
  )
}
