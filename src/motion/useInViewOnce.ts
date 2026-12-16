import { useEffect, useRef, useState } from 'react';

const SKIP_KEY = 'am-skip-motion';
export const MOTION_SKIP_EVENT = 'am-motion-skip';

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

export function isSkipMotionEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  if (document.documentElement.classList.contains('is-instant')) return true;
  try {
    return sessionStorage.getItem(SKIP_KEY) === '1';
  } catch {
    return false;
  }
}

export function isMotionDisabled(): boolean {
  return prefersReducedMotion() || isSkipMotionEnabled();
}

export function enableSkipMotion(): void {
  if (typeof window === 'undefined') return;
  document.documentElement.classList.add('is-instant');
  try {
    sessionStorage.setItem(SKIP_KEY, '1');
  } catch {
    // storage may be restricted in private frames
  }
  window.dispatchEvent(new CustomEvent(MOTION_SKIP_EVENT));
}

/**
 * Triggers strictly ONCE when an element enters the viewport during scroll.
 * Never resets when scrolling back up. Resolves immediately when Skip or
 * prefers-reduced-motion is active.
 */
export function useInViewOnce<T extends HTMLElement = HTMLDivElement>(threshold = 0.12) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState<boolean>(() => isMotionDisabled());

  useEffect(() => {
    if (inView) return;

    const onSkip = () => setInView(true);
    window.addEventListener(MOTION_SKIP_EVENT, onSkip);

    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) {
      setInView(true);
      return () => window.removeEventListener(MOTION_SKIP_EVENT, onSkip);
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin: '0px 0px -10% 0px' },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.removeEventListener(MOTION_SKIP_EVENT, onSkip);
    };
  }, [inView, threshold]);

  return { ref, inView };
}
