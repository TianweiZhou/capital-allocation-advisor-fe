import { useEffect, useState } from 'react'

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Counts from 0 to target once, after `delay` ms (instant when reduced motion is on). */
export function useCountUp(target: number, duration = 1100, delay = 0) {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0))
  useEffect(() => {
    if (prefersReducedMotion()) { setValue(target); return }
    let raf = 0
    let t0 = 0
    const timer = window.setTimeout(() => {
      const step = (t: number) => {
        if (!t0) t0 = t
        const p = Math.min(1, (t - t0) / duration)
        setValue(Math.round(target * (1 - Math.pow(1 - p, 3))))
        if (p < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }, delay)
    return () => { window.clearTimeout(timer); cancelAnimationFrame(raf) }
  }, [target, duration, delay])
  return value
}
