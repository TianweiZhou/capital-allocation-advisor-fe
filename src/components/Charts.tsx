import {
  BarElement, CategoryScale, Chart as ChartJS, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip,
} from 'chart.js'
import { Bar, Line } from 'react-chartjs-2'
import { money } from '../format'
import type { Report } from '../types'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Filler, Legend, Tooltip)

const MOVE_COLORS = ['#6d28d9', '#2563eb', '#0d9488', '#65a30d', '#ca8a04']
const GRAY = '#9ca3af'
const moneyAxis = { ticks: { callback: (v: string | number) => money(Number(v)) } }
const base = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index' as const, intersect: false },
  plugins: {
    legend: { labels: { boxWidth: 12, font: { size: 11 }, filter: (item: { text: string }) => !item.text.endsWith(' low') } },
    tooltip: { filter: (c: { dataset: { label?: string } }) => !c.dataset.label?.endsWith(' low'),
      callbacks: { label: (c: { dataset: { label?: string }; parsed: { y: number | null } }) =>
      c.parsed.y === null ? '' : `${c.dataset.label}: ${money(c.parsed.y)}` } },
  },
}

export function AccuracyChart({ r }: { r: Report }) {
  const hist = r.history
  const start = Math.max(0, hist.months.length - 15)
  const labels = hist.months.slice(start)
  const offset = labels.length - r.backtest.months.length
  const pad = (v: number[]) => [...Array(offset).fill(null), ...v]
  const styles = [{ color: '#2563eb', dash: [] }, { color: '#f97316', dash: [6, 4] }, { color: '#16a34a', dash: [2, 3] }]
  return (
    <div className="chart">
      <Line
        options={{ ...base, scales: { y: moneyAxis } }}
        data={{
          labels: labels.map((m) => `M${m}`),
          datasets: [
            { label: 'Actual', data: hist.mrr.slice(start), borderColor: GRAY, pointRadius: 0, borderWidth: 2 },
            ...r.backtest.series.map((s, i) => ({
              label: s.label.split(' (')[0], data: pad(s.values), borderColor: styles[i].color,
              borderDash: styles[i].dash, pointRadius: 3, borderWidth: 2,
            })),
          ],
        }}
      />
    </div>
  )
}

export function ScenarioChart({ r }: { r: Report }) {
  const hist = r.history
  const start = Math.max(0, hist.months.length - 9)
  const labels = [...hist.months.slice(start), ...r.months.forecast]
  const nh = hist.months.length - start
  const pad = (v: number[]) => [...Array(nh).fill(null), ...v]
  const hold = r.scenarios.find((s) => s.move === 'hold') ?? r.scenarios[2]
  return (
    <div className="chart">
      <Line
        options={{ ...base, scales: { y: moneyAxis } }}
        data={{
          labels: labels.map((m) => `M${m}`),
          datasets: [
            { label: 'History', data: [...hist.mrr.slice(start), ...r.months.forecast.map(() => null)],
              borderColor: GRAY, pointRadius: 0, borderWidth: 2 },
            { label: 'Likely range (hold) low', data: pad(hold.mrr.likely_low), borderColor: 'transparent',
              pointRadius: 0, fill: false },
            { label: 'Likely range (hold)', data: pad(hold.mrr.likely_high), borderColor: 'transparent',
              backgroundColor: 'rgba(156,163,175,0.18)', pointRadius: 0, fill: '-1' },
            ...r.scenarios.map((s, i) => ({
              label: s.label, data: pad(s.mrr.forecast), borderColor: MOVE_COLORS[i], pointRadius: 0, borderWidth: 2,
            })),
            ...r.scenarios.filter((s) => s.mrr_answer_key).map((s) => ({
              label: `${s.label} (answer key)`, data: pad(s.mrr_answer_key!), borderColor: 'transparent',
              pointStyle: 'crossRot' as const, pointRadius: 5, pointBorderColor: MOVE_COLORS[r.scenarios.indexOf(s)],
              showLine: false,
            })),
          ],
        }}
        plugins={[]}
      />
    </div>
  )
}

export function DecisionChart({ r }: { r: Report }) {
  const { growth, min_runway_months } = r.targets
  const growthPts = r.scenarios.map((s) => s.next_quarter.growth * 100)
  const runway = r.scenarios.map((s) => Math.min(s.next_quarter.runway_months ?? 40, 40))
  return (
    <div className="chart">
      <Bar
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { boxWidth: 12, font: { size: 11 } } },
            tooltip: { callbacks: { label: (c) => c.datasetIndex === 0
              ? `Growth: ${Number(c.parsed.y).toFixed(1)}% (target ${(growth * 100).toFixed(0)}%)`
              : `Runway: ${Number(c.parsed.y).toFixed(1)} months (min ${min_runway_months})` } },
          },
          scales: {
            y: { position: 'left', min: 0, suggestedMax: growth * 100 * 1.4, title: { display: true, text: 'Growth incl. delayed effect (%)' } },
            y2: { position: 'right', min: 0, suggestedMax: 40, grid: { drawOnChartArea: false },
              title: { display: true, text: 'Runway (months, capped at 40)' } },
          },
        }}
        data={{
          labels: r.scenarios.map((s) => s.label),
          datasets: [
            { label: `Growth (target ${(growth * 100).toFixed(0)}%)`, data: growthPts,
              backgroundColor: '#2563eb', yAxisID: 'y' },
            { label: `Lowest runway (minimum ${min_runway_months} months)`, data: runway, backgroundColor: '#f59e0b', yAxisID: 'y2' },
          ],
        }}
      />
    </div>
  )
}
