// Motion for the business pitch pages: Lenis smooth scroll + GSAP ScrollTrigger reveals.
// Everything is off when the viewer prefers reduced motion.
import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { useEffect, type RefObject } from 'react'
import { prefersReducedMotion } from './motion'

gsap.registerPlugin(ScrollTrigger, useGSAP)

let lenis: Lenis | null = null

/** Smooth wheel scrolling while the calling page is mounted (touch keeps native scrolling). */
export function useSmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return
    const l = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      // ⌘-scroll is the chart's zoom gesture: leave it to the chart
      virtualScroll: ({ event }) => !(event as WheelEvent).metaKey,
    })
    lenis = l
    l.on('scroll', ScrollTrigger.update)
    const tick = (t: number) => l.raf(t * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    return () => {
      gsap.ticker.remove(tick)
      gsap.ticker.lagSmoothing(500, 33)
      l.destroy()
      lenis = null
    }
  }, [])
}

/** Jump without animation (used when switching between the list and a company page). */
export function jumpTo(y: number) {
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
  else window.scrollTo({ top: y })
  ScrollTrigger.refresh()
}

/** Smooth scroll to an element (falls back to the browser's smooth scroll). */
export function scrollToEl(el: Element | null) {
  if (!el) return
  if (lenis) lenis.scrollTo(el as HTMLElement, { offset: -60, duration: 1.2 })
  else el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

/** Elements with class `p-reveal` inside `scope` fade up as they scroll into view, in small staggered groups. */
export function useReveal(scope: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useGSAP(() => {
    if (prefersReducedMotion()) return
    const els = gsap.utils.toArray<HTMLElement>('.p-reveal')
    if (!els.length) return
    gsap.set(els, { autoAlpha: 0, y: 28 })
    ScrollTrigger.batch(els, {
      start: 'top 90%',
      once: true,
      onEnter: (batch) => gsap.to(batch, {
        autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.09, overwrite: true, clearProps: 'transform',
      }),
    })
  }, { scope, dependencies: deps, revertOnUpdate: true })
}

export { gsap, ScrollTrigger, useGSAP }
