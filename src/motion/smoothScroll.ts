/**
 * Global inertial scroll (Lenis) wired into the GSAP ticker and ScrollTrigger.
 *
 * - One instance for the whole app, driven by `gsap.ticker` (single rAF loop).
 * - `lockScroll(reason)` / `unlockScroll(reason)` reference-counted locks for
 *   overlays, the intro curtain and modals.
 * - `getScrollVelocity()` exposes a smoothed, normalized scroll velocity in
 *   [-1, 1] that the WebGL scene maps to distortion / chromatic aberration.
 * - Falls back to native scroll when motion is disabled (Skip / reduced motion).
 */
import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './gsap';
import { isMotionDisabled, MOTION_SKIP_EVENT } from './useInViewOnce';

let lenis: Lenis | null = null;
let tickerFn: ((time: number) => void) | null = null;
let skipHandler: (() => void) | null = null;

const locks = new Set<string>();
let rawVelocity = 0;
let smoothVelocity = 0;

/** Smoothed, normalized scroll velocity in [-1, 1]. */
export function getScrollVelocity(): number {
  return smoothVelocity;
}

export function isSmoothScrollActive(): boolean {
  return lenis !== null;
}

export function initSmoothScroll(): () => void {
  if (typeof window === 'undefined') return () => undefined;
  if (lenis || isMotionDisabled()) return () => undefined;

  const instance = new Lenis({
    lerp: 0.09,
    wheelMultiplier: 0.95,
    smoothWheel: true,
    syncTouch: false,
    autoRaf: false,
    anchors: false,
    autoResize: true,
    stopInertiaOnNavigate: true,
    allowNestedScroll: true,
    overscroll: true,
  });
  lenis = instance;

  instance.on('scroll', (l) => {
    ScrollTrigger.update();
    // Lenis velocity is px per frame; 42 px/frame ≈ a hard flick
    rawVelocity = Math.max(-1, Math.min(1, (l.velocity ?? 0) / 42));
  });

  tickerFn = (time: number) => {
    instance.raf(time * 1000);
    smoothVelocity += (rawVelocity - smoothVelocity) * 0.12;
    rawVelocity *= 0.9;
    if (Math.abs(smoothVelocity) < 0.0005) smoothVelocity = 0;
  };
  gsap.ticker.add(tickerFn);
  gsap.ticker.lagSmoothing(0);

  if (locks.size > 0) instance.stop();

  const dispose = () => {
    if (tickerFn) gsap.ticker.remove(tickerFn);
    tickerFn = null;
    instance.off('scroll', ScrollTrigger.update);
    instance.destroy();
    if (lenis === instance) lenis = null;
    rawVelocity = 0;
    smoothVelocity = 0;
    if (skipHandler) window.removeEventListener(MOTION_SKIP_EVENT, skipHandler);
    skipHandler = null;
  };

  skipHandler = () => dispose();
  window.addEventListener(MOTION_SKIP_EVENT, skipHandler);

  return dispose;
}

export function lockScroll(reason: string): void {
  locks.add(reason);
  lenis?.stop();
}

export function unlockScroll(reason: string): void {
  locks.delete(reason);
  if (locks.size === 0) lenis?.start();
}

/** Recalculate Lenis dimensions + all ScrollTriggers (layout changed). */
export function refreshScroll(): void {
  lenis?.resize();
  ScrollTrigger.refresh();
}

export interface ScrollToOptions {
  offset?: number;
  duration?: number;
  immediate?: boolean;
}

/**
 * Smooth programmatic scroll that understands Lenis, ScrollTrigger pins and
 * fixed headers. Falls back to native scrolling when Lenis is not active.
 */
export function scrollToTarget(
  target: number | string | HTMLElement,
  { offset = -64, duration = 1.5, immediate = false }: ScrollToOptions = {},
): void {
  if (lenis) {
    lenis.scrollTo(target, {
      offset,
      duration,
      immediate,
      force: true,
      easing: (t: number) => 1 - Math.pow(1 - t, 4),
    });
    return;
  }

  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const behavior: ScrollBehavior = immediate || reduce ? 'auto' : 'smooth';

  if (typeof target === 'number') {
    window.scrollTo({ top: target, behavior });
    return;
  }
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY + offset;
  window.scrollTo({ top, behavior });
}

/** Jump to top instantly (route change). */
export function resetScrollPosition(): void {
  if (lenis) {
    lenis.scrollTo(0, { immediate: true, force: true });
    lenis.resize();
  }
  window.scrollTo(0, 0);
}
