import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { startVideoPreload } from '../lib/videoPreloader';
import { isMotionDisabled, prefersReducedMotion } from './useInViewOnce';
import { resetScrollPosition, scrollToTarget } from './smoothScroll';

interface TransitionCtx {
  /** Navigate with smooth curtain transition between pages (instant when reduced motion is active) */
  goTo: (to: string) => void;
  /** The site starts straight on the hero — kept for consumers that sync with the opening scene. */
  siteReady: boolean;
  /** True when prefers-reduced-motion is active */
  skipMotion: boolean;
  /** Warm up heavy footage URLs in the background (never blocks the hero) */
  registerPreloadVideos: (urls: readonly (string | undefined | null)[]) => void;
}

const Ctx = createContext<TransitionCtx>({
  goTo: () => undefined,
  siteReady: true,
  skipMotion: false,
  registerPreloadVideos: () => undefined,
});

export function useTransitionNavigate() {
  return useContext(Ctx);
}

type CurtainPhase = 'idle' | 'entering' | 'leaving';

export function PageTransitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const initialInstant = isMotionDisabled();

  const [skipMotion] = useState<boolean>(initialInstant);
  const [phase, setPhase] = useState<CurtainPhase>('idle');
  const timersRef = useRef<number[]>([]);
  const preloadUrlsRef = useRef<string[]>([]);
  const preloadHandleRef = useRef<ReturnType<typeof startVideoPreload> | null>(null);
  const preloadStartedRef = useRef(false);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    if (skipMotion) document.documentElement.classList.add('is-instant');
  }, [skipMotion]);

  // Background warm-up only: the opening title card plays immediately, no preloader gate.
  const registerPreloadVideos = useCallback((urls: readonly (string | undefined | null)[]) => {
    const clean = urls.filter((u): u is string => Boolean(u && u.trim()));
    if (clean.length === 0) return;
    const merged = Array.from(new Set([...preloadUrlsRef.current, ...clean]));
    preloadUrlsRef.current = merged;
    if (preloadStartedRef.current) return;
    preloadStartedRef.current = true;
    preloadHandleRef.current = startVideoPreload(merged, 15000);
  }, []);

  useEffect(
    () => () => {
      clearTimers();
      preloadHandleRef.current?.cancel();
    },
    [],
  );

  const goTo = useCallback(
    (to: string) => {
      if (to === pathname) {
        scrollToTarget(0, { offset: 0, duration: 1.2 });
        return;
      }
      if (isMotionDisabled() || prefersReducedMotion() || to.startsWith('/admin') || pathname.startsWith('/admin')) {
        navigate(to);
        resetScrollPosition();
        return;
      }

      clearTimers();
      setPhase('entering');

      const tSwap = window.setTimeout(() => {
        navigate(to);
        resetScrollPosition();
        setPhase('leaving');
      }, 400);

      const tDone = window.setTimeout(() => {
        setPhase('idle');
      }, 920);

      timersRef.current.push(tSwap, tDone);
    },
    [navigate, pathname],
  );

  return (
    <Ctx.Provider value={{ goTo, siteReady: true, skipMotion, registerPreloadVideos }}>
      {children}

      {phase !== 'idle' && (
        <div
          className={`l-curtain l-curtain--route ${phase === 'entering' ? 'is-entering' : 'is-leaving'}`}
          aria-hidden="true"
        >
          <div className="l-curtain-content">
            <span className="l-curtain-brand">
              always<span className="text-signal">.</span>media
            </span>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
