import { useEffect, useMemo, useState } from 'react'
import { prefersReducedMotion } from './motion'
import { MOVE_COLOR, MOVE_KEYS, type MoveKey } from './types'

export interface FieldDot { id: string; move: MoveKey; risk?: boolean; rank: number }

interface Props {
  dots: FieldDot[]
  selected?: string | null
  dimmed?: (d: FieldDot) => boolean
  onSelect?: (id: string) => void
  laneLabel: (k: MoveKey) => string
  ariaLabel: string
  /** tallest lane height as a share of the width */
  aspect?: number
}

const W = 1000
const LANE = W / 5
const BASE_H = 220

// deterministic scatter start, so the sort looks the same on every load
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967295 }

/** Every company as a dot. On mount the dots fly from a scatter into one lane per recommended move. */
export default function DotField({ dots, selected, dimmed, onSelect, laneLabel, ariaLabel, aspect = 0.45 }: Props) {
  const [sorted, setSorted] = useState(prefersReducedMotion)
  useEffect(() => {
    if (prefersReducedMotion()) return
    const t = window.setTimeout(() => setSorted(true), 350)
    return () => window.clearTimeout(t)
  }, [])

  const layout = useMemo(() => {
    const byLane = MOVE_KEYS.map((k) => dots.filter((d) => d.move === k).sort((a, b) => a.rank - b.rank))
    const max = Math.max(1, ...byLane.map((l) => l.length))
    // columns per lane chosen so the tallest lane is about `aspect` x the width: big dots, readable at any size
    const cols = Math.min(16, Math.max(3, Math.ceil(Math.sqrt((max * (LANE - 30)) / (aspect * W)))))
    const step = Math.min(34, (LANE - 30) / cols)
    const rows = Math.ceil(max / cols)
    const h = Math.max(BASE_H, rows * step + 30)
    const pos = new Map<string, { x: number; y: number; sx: number; sy: number; delay: number }>()
    byLane.forEach((lane, li) => {
      const x0 = li * LANE + (LANE - cols * step) / 2 + step / 2
      lane.forEach((d, i) => {
        const r = Math.floor(i / cols)
        const c = i % cols
        pos.set(d.id, {
          x: x0 + c * step, y: h - 14 - r * step - step / 2,
          sx: 20 + hash(d.id) * (W - 40), sy: 20 + hash(d.id + 'y') * (h - 60),
          delay: li * 90 + Math.min(i, 60) * 7,
        })
      })
    })
    return { pos, h, r: step * 0.36, counts: byLane.map((l) => l.length) }
  }, [dots, aspect])

  return (
    <div className="dotfield">
      <svg viewBox={`0 0 ${W} ${layout.h}`} role="img" aria-label={ariaLabel} className={sorted ? 'is-sorted' : ''}>
        {MOVE_KEYS.map((k, li) => (
          <line key={k} x1={li * LANE + 12} x2={(li + 1) * LANE - 12} y1={layout.h - 6} y2={layout.h - 6} className="dotfield-base" />
        ))}
        {dots.map((d) => {
          const p = layout.pos.get(d.id)!
          const x = sorted ? p.x : p.sx
          const y = sorted ? p.y : p.sy
          const isSel = selected === d.id
          return (
            <circle
              key={d.id}
              r={isSel ? layout.r * 1.6 : layout.r}
              className={`dot${d.risk ? ' risk' : ''}${isSel ? ' sel' : ''}${dimmed?.(d) ? ' dim' : ''}${onSelect ? ' clickable' : ''}`}
              style={{ transform: `translate(${x}px, ${y}px)`, transitionDelay: sorted ? `${p.delay}ms, 0ms, 0ms` : '0ms', fill: MOVE_COLOR[d.move] }}
              onClick={onSelect ? () => onSelect(d.id) : undefined}
            >
              {onSelect && <title>Company {d.id}</title>}
            </circle>
          )
        })}
      </svg>
      <div className="dotfield-lanes" aria-hidden="true">
        {MOVE_KEYS.map((k, i) => (
          <div key={k}><b style={{ color: MOVE_COLOR[k] }}>{laneLabel(k)}</b><span>{layout.counts[i]}</span></div>
        ))}
      </div>
      <div className="dotfield-axis" aria-hidden="true"><span>Cut marketing</span><span>Raise marketing</span></div>
    </div>
  )
}
