import { useRef, useState } from 'react'
import { prefersReducedMotion } from './motion'
import { gsap, ScrollTrigger, useGSAP } from './smooth'
import { MOVE_COLOR } from './types'

// Fixed figures from the team's 200-company test (backend evaluation scripts); no company data.
const RIGHT = 75
const GUESS = 20

const COLORS = Object.values(MOVE_COLOR)
// well-spread pseudo-random value in [0, 1) for index k (deterministic)
const rnd = (k: number, salt = 0) => { const x = Math.sin(k * 12.9898 + salt * 78.233) * 43758.5453; return x - Math.floor(x) }

// Shared SVG defs: glow filter and gradients (ids are unique per picture via the prefix).
function Glow({ id, blur = 6 }: { id: string; blur?: number }) {
  return (
    <filter id={id} x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation={blur} result="b" />
      <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
  )
}

/** 1. Precision dial: a glowing 75% arc inside a watch-like bezel; a faint 20% arc for guessing. */
function Dial() {
  const cx = 200, cy = 150
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2
    const r1 = i % 5 ? 128 : 123
    return <line key={i} x1={cx + Math.cos(a) * r1} y1={cy + Math.sin(a) * r1} x2={cx + Math.cos(a) * 133} y2={cy + Math.sin(a) * 133}
      className={i % 5 ? 'wd-tick' : 'wd-tick major'} />
  })
  return (
    <svg viewBox="0 0 400 300" className="wb-svg" role="img"
      aria-label={`Pacemaker picks the best move for ${RIGHT}% of companies; guessing gets ${GUESS}%.`}>
      <defs>
        <linearGradient id="wd-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5cc49a" /><stop offset="0.55" stopColor="#3a8f6b" /><stop offset="1" stopColor="#1f6f8b" />
        </linearGradient>
        <Glow id="wd-glow" blur={5} />
      </defs>
      <g className="wd-spin">{ticks}</g>
      <circle cx={cx} cy={cy} r="104" className="wd-track" />
      <circle cx={cx} cy={cy} r="104" pathLength={100} className="wb-arc wd-main" data-len={RIGHT} style={{ strokeDasharray: `${RIGHT} 100` }}
        stroke="url(#wd-g)" filter="url(#wd-glow)" transform={`rotate(-90 ${cx} ${cy})`} />
      <circle cx={cx} cy={cy} r="80" className="wd-track thin" />
      <circle cx={cx} cy={cy} r="80" pathLength={100} className="wb-arc wd-guess" data-len={GUESS} style={{ strokeDasharray: `${GUESS} 100` }}
        transform={`rotate(-90 ${cx} ${cy})`} />
      <text x={cx} y={cy + 8} textAnchor="middle" className="wd-num"><tspan className="wb-count" data-to={RIGHT}>{RIGHT}</tspan>%</text>
      <text x={cx} y={cy + 34} textAnchor="middle" className="wd-sub">best move</text>
      <g className="wb-fade" transform="translate(0 6)">
        <circle cx="128" cy="286" r="4" fill="url(#wd-g)" /><text x="138" y="290" className="wd-key">Pacemaker {RIGHT}%</text>
        <circle cx="238" cy="286" r="4" className="wd-key-dot" /><text x="248" y="290" className="wd-key">Guessing {GUESS}%</text>
      </g>
    </svg>
  )
}

/** 2. Convergence: one thread per company, all flowing into one shared answer. */
function Converge() {
  const end = { x: 300, y: 150 }
  const N = 30
  const threads = Array.from({ length: N }, (_, k) => {
    const y0 = 24 + (k / (N - 1)) * 250 + (rnd(k, 1) - 0.5) * 8
    const x0 = 14 + rnd(k, 2) * 46
    const d = `M${x0.toFixed(1)},${y0.toFixed(1)} C${(120 + rnd(k, 3) * 50).toFixed(1)},${y0.toFixed(1)} ${(190 + rnd(k, 4) * 30).toFixed(1)},${end.y} ${end.x},${end.y}`
    return { d, x0, y0, color: COLORS[Math.floor(rnd(k, 5) * 5)], delay: rnd(k, 6) * 2.4 }
  })
  return (
    <svg viewBox="0 0 400 300" className="wb-svg" role="img"
      aria-label="Many company histories flow into one shared estimate of when marketing pays off.">
      <defs>
        <radialGradient id="wc-node"><stop offset="0" stopColor="#3a8f6b" stopOpacity="0.55" /><stop offset="0.5" stopColor="#5cc49a" stopOpacity="0.25" /><stop offset="1" stopColor="#5cc49a" stopOpacity="0" /></radialGradient>
        <linearGradient id="wc-out" x1="0" x2="1"><stop offset="0" stopColor="#3a8f6b" /><stop offset="1" stopColor="#3a8f6b" stopOpacity="0" /></linearGradient>
        <Glow id="wc-glow" blur={5} />
      </defs>
      {threads.map((t, k) => (
        <g key={k}>
          <path d={t.d} pathLength={1} className="wb-draw wc-thread" style={{ stroke: t.color }} />
          <path d={t.d} pathLength={100} className="wc-flow" style={{ stroke: t.color, animationDelay: `-${t.delay.toFixed(2)}s` }} />
          <circle cx={t.x0} cy={t.y0} r="2.2" className="wb-pop" style={{ fill: t.color }} />
        </g>
      ))}
      <path d={`M${end.x},${end.y} C330,150 345,118 392,96`} pathLength={1} className="wb-draw wc-out" stroke="url(#wc-out)" filter="url(#wc-glow)" />
      <circle cx={end.x} cy={end.y} r="34" fill="url(#wc-node)" className="wb-pop wc-halo" />
      <circle cx={end.x} cy={end.y} r="18" className="wc-pulse" />
      <circle cx={end.x} cy={end.y} r="6.5" className="wb-pop wc-core" filter="url(#wc-glow)" />
      <text x="16" y="292" className="wd-key wb-fade">Every company</text>
      <text x={end.x} y="206" textAnchor="middle" className="wd-key wb-fade">One shared answer</text>
    </svg>
  )
}

/** 3. Glass layers: forecast, costs, burn and runway, each built on the one above. */
function Layers() {
  const cx = 142, w = 104, h = 50, step = 50
  const layers: [string, string][] = [['Revenue forecast', '#3a8f6b'], ['Costs & marketing', '#8c93a8'], ['Burn', '#d36b4c'], ['Runway', '#1f6f8b']]
  const top = 78
  return (
    <svg viewBox="0 0 400 300" className="wb-svg" role="img"
      aria-label="Revenue forecast, then costs and marketing, then burn, then runway: each calculated from the step before.">
      <defs>
        {layers.map(([, c], i) => (
          <linearGradient key={i} id={`wl-g${i}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={c} stopOpacity="0.9" /><stop offset="1" stopColor={c} stopOpacity="0.25" />
          </linearGradient>
        ))}
        <Glow id="wl-glow" blur={8} />
      </defs>
      {layers.map(([label, c], i) => {
        const y = top + i * step
        const face = `M${cx},${y - h / 2} L${cx + w},${y} L${cx},${y + h / 2} L${cx - w},${y} Z`
        const side = `M${cx - w},${y} L${cx},${y + h / 2} L${cx + w},${y} L${cx + w},${y + 7} L${cx},${y + h / 2 + 7} L${cx - w},${y + 7} Z`
        const last = i === layers.length - 1
        return (
          <g key={label} className="wb-drop">
            <g className="wl-float" style={{ animationDelay: `${i * 0.5}s` }}>
              <path d={side} fill={c} opacity="0.35" />
              <path d={face} fill={`url(#wl-g${i})`} stroke={c} strokeOpacity="0.9" strokeWidth="1" filter={last ? 'url(#wl-glow)' : undefined} />
              <line x1={cx + w * 0.55} y1={y} x2={cx + w + 20} y2={y} className="wl-lead" />
              <circle cx={cx + w + 20} cy={y} r="2.5" fill={c} />
              <text x={cx + w + 28} y={y + 4} className={`wd-key${last ? ' strong' : ''}`}>{label}</text>
            </g>
          </g>
        )
      })}
    </svg>
  )
}

const BLOCKS = [
  {
    title: `${RIGHT}% right.`,
    body: `On a 200-company test, Pacemaker picked the best marketing move for three in four companies, where guessing gets one in five. When it missed, it missed by little.`,
    art: <Dial />,
  },
  {
    title: 'Learns from your whole portfolio.',
    body: `One company’s 30 months can’t show when marketing pays off. Pacemaker measures it across all your companies at once, so every company benefits from the others: most of the extra revenue arrives two to three months after the spend.`,
    art: <Converge />,
  },
  {
    title: 'Cash is calculated, not guessed.',
    body: `Revenue is forecast; costs, burn, cash and runway follow from that forecast and your plan, step by step, so every number can be checked.`,
    art: <Layers />,
  },
]

/** "Why Pacemaker?": a pinned headline with three blocks that light up as they scroll past (lenis.dev style). */
export default function WhyBlocks() {
  const root = useRef<HTMLElement | null>(null)
  const [active, setActive] = useState(0)

  useGSAP(() => {
    if (prefersReducedMotion()) return
    root.current?.classList.add('wb-motion')
    gsap.utils.toArray<HTMLElement>('.wb-block').forEach((b, i) => {
      ScrollTrigger.create({
        trigger: b, start: 'top 62%', end: 'bottom 38%',
        onToggle: (st) => { b.classList.toggle('on', st.isActive); if (st.isActive) setActive(i) },
      })
      // the picture drifts a little slower than the text
      gsap.fromTo(b.querySelector('.wb-card'), { y: 70 }, { y: -40, ease: 'none', scrollTrigger: { trigger: b, start: 'top bottom', end: 'bottom top', scrub: true } })

      // each picture builds itself once, when its block arrives
      const q = gsap.utils.selector(b)
      const tl = gsap.timeline({ scrollTrigger: { trigger: b, start: 'top 65%', once: true }, onComplete: () => b.classList.add('built') })
      q('.wb-arc').forEach((el, k) => {
        const len = Number(el.dataset.len)
        tl.fromTo(el, { strokeDasharray: `0 100` }, { strokeDasharray: `${len} 100`, duration: 1.4, ease: 'power3.inOut' }, k * 0.25)
      })
      if (q('.wb-draw').length) tl.fromTo(q('.wb-draw'), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut', stagger: 0.025 }, 0)
      if (q('.wb-pop').length) tl.from(q('.wb-pop'), { scale: 0, transformOrigin: 'center', transformBox: 'fill-box', duration: 0.5, ease: 'back.out(2.2)', stagger: 0.015 }, 0.1)
      if (q('.wb-drop').length) tl.from(q('.wb-drop'), { y: -60, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.22 }, 0)
      if (q('.wb-fade').length) tl.from(q('.wb-fade'), { autoAlpha: 0, duration: 0.6 }, '-=0.4')
      q('.wb-count').forEach((el) => {
        const p = { v: 0 }
        tl.to(p, { v: Number(el.dataset.to), duration: 1.4, ease: 'power3.inOut', onUpdate: () => { el.textContent = String(Math.round(p.v)) } }, 0)
      })
    })
  }, { scope: root })

  return (
    <section className="p-band wb" ref={root} aria-labelledby="wb-title">
      <div className="wb-pin">
        <h2 id="wb-title">Why<br />Pacemaker?</h2>
        <p className="wb-step-no" aria-hidden="true"><b>0{active + 1}</b> / 0{BLOCKS.length}</p>
        <div className="wb-progress" aria-hidden="true">
          {BLOCKS.map((_, i) => <span key={i} className={i <= active ? 'on' : ''} />)}
        </div>
      </div>
      <div className="wb-list">
        {BLOCKS.map((b, i) => (
          <article key={b.title} className={`wb-block${i === 0 ? ' on' : ''}`}>
            <div className="wb-text">
              <h3>{b.title}</h3>
              <p>{b.body}</p>
            </div>
            <div className="wb-card">{b.art}</div>
          </article>
        ))}
      </div>
    </section>
  )
}
