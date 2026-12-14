import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { prefersReducedMotion } from './useInViewOnce';

interface TransitionCtx {
  /** Navigate with Lusion-style curtain wipe transition between pages */
  goTo: (to: string) => void;
  /** True once the initial page-open preloader curtain has lifted */
  siteReady: boolean;
}

const Ctx = createContext<TransitionCtx>({
  goTo: () => undefined,
  siteReady: true,
});

export function useTransitionNavigate() {
  return useContext(Ctx);
}

type CurtainPhase = 'idle' | 'entering' | 'leaving';

/**
 * Motion-design page transition layer:
 * 1. Crisp initial preloader curtain (00 -> 100 in ~720ms) that lifts cleanly into Hero.
 * 2. Full-screen rounded curtain wipe between routes (/, /work, /showreel).
 * Skipped automatically for prefers-reduced-motion and /admin.
 */
export function PageTransitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const reduced = prefersReducedMotion();
  const skipPreloader = reduced || pathname.startsWith('/admin');

  const [siteReady, setSiteReady] = useState<boolean>(skipPreloader);
  const [introVisible, setIntroVisible] = useState<boolean>(!skipPreloader);
  const [introLifting, setIntroLifting] = useState<boolean>(false);
  const [pct, setPct] = useState<number>(skipPreloader ? 100 : 0);

  const [phase, setPhase] = useState<CurtainPhase>('idle');
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  // Initial cinema curtain reveal on first visit
  useEffect(() => {
    if (skipPreloader) return;

    const start = performance.now();
    const countDuration = 580;
    let raf = 0;

    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / countDuration));
      const eased = 1 - Math.pow(1 - p, 3);
      setPct(Math.round(eased * 100));
      if (p < 1) {
        raf = requestAnimationFrame(step);
      } else {
        setIntroLifting(true);
        const t1 = window.setTimeout(() => setSiteReady(true), 160);
        const t2 = window.setTimeout(() => setIntroVisible(false), 760);
        timersRef.current.push(t1, t2);
      }
    };
    raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      clearTimers();
    };
  }, [skipPreloader]);

  const goTo = useCallback(
    (to: string) => {
      if (to === pathname) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (prefersReducedMotion() || to.startsWith('/admin') || pathname.startsWith('/admin')) {
        navigate(to);
        return;
      }

      clearTimers();
      setPhase('entering');

      const tSwap = window.setTimeout(() => {
        navigate(to);
        window.scrollTo(0, 0);
        setPhase('leaving');
      }, 420);

      const tDone = window.setTimeout(() => {
        setPhase('idle');
      }, 960);

      timersRef.current.push(tSwap, tDone);
    },
    [navigate, pathname],
  );

  useEffect(() => () => clearTimers(), []);

  return (
    <Ctx.Provider value={{ goTo, siteReady }}>
      {children}

      {/* Initial site-open curtain */}
      {introVisible && (
        <div
          className={`l-curtain l-curtain--intro ${introLifting ? 'is-lifting' : ''}`}
          aria-hidden="true"
        >
          <div className="l-curtain-content">
            <span className="l-curtain-brand">
              always<span className="text-signal">.</span>media
            </span>
            <span className="l-curtain-pct">{String(pct).padStart(3, '0')}</span>
          </div>
        </div>
      )}

      {/* Route-to-route motion transition curtain */}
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
