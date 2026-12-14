import { useEffect, useRef, useState, type ReactNode } from 'react';
import { prefersReducedMotion, useInViewOnce } from './useInViewOnce';

/**
 * Minimal vertical scroll-progress rail pinned to the right edge (lusion.co signature).
 */
export function ScrollProgressBar() {
  const thumbRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const thumb = thumbRef.current;
    if (!thumb) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, window.scrollY / max));
      thumb.style.transform = `translate3d(0, ${(p * 260).toFixed(2)}%, 0)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div className="l-scroll-rail" aria-hidden="true">
      <div className="l-scroll-track">
        <div ref={thumbRef} className="l-scroll-thumb" />
      </div>
    </div>
  );
}

/**
 * Lusion-style masked clip-path + inner zoom-settle reveal for project cards and media.
 */
export function MediaReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const { ref, inView } = useInViewOnce<HTMLDivElement>(0.12);

  return (
    <div
      ref={ref}
      className={`l-media-reveal ${inView ? 'is-in' : ''} ${className}`.trim()}
      style={{ transitionDelay: `${delay}ms` }}
    >
      <div className="l-media-reveal-inner">{children}</div>
    </div>
  );
}

/**
 * Animated 1px hairline divider that draws left-to-right on viewport entry.
 */
export function LineReveal({ className = '', tone = 'light' }: { className?: string; tone?: 'light' | 'dark' }) {
  const { ref, inView } = useInViewOnce<HTMLDivElement>(0.1);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`l-line-draw ${inView ? 'is-in' : ''} ${tone === 'dark' ? 'bg-white/15' : 'bg-line'} ${className}`.trim()}
    />
  );
}

/**
 * Bold expressive Signal Red SVG ribbon that draws smoothly behind section
 * display typography as the user scrolls (inspired by lusion.co Bold Ideas ribbon).
 */
export function ScrollRibbon({ className = '' }: { className?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const path = pathRef.current;
    if (!wrap || !path) return;

    const len = path.getTotalLength();
    path.style.strokeDasharray = String(len);

    if (prefersReducedMotion()) {
      path.style.strokeDashoffset = '0';
      return;
    }

    let raf = 0;
    const update = () => {
      raf = 0;
      const r = wrap.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const p = Math.min(1, Math.max(0, (vh * 0.92 - r.top) / (vh * 0.85)));
      path.style.strokeDashoffset = String(len * (1 - p));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div ref={wrapRef} className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`.trim()} aria-hidden="true">
      <svg viewBox="0 0 1200 420" preserveAspectRatio="none" className="h-full w-full" fill="none">
        <path
          ref={pathRef}
          d="M-60 45 C 180 70, 330 190, 405 360"
          stroke="#F43B39"
          strokeWidth="22"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

/**
 * Signature Lusion scroll-expanding "PLAY [>] REEL" centerpiece.
 * Scales smoothly from a framed preview up to full showcase width as you scroll,
 * spreading PLAY and REEL outward from the central pill play button.
 */
export function ExpandingReel({
  poster,
  videoSrc,
  onPlay,
}: {
  poster?: string;
  videoSrc?: string;
  onPlay: () => void;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLButtonElement>(null);
  const leftWordRef = useRef<HTMLSpanElement>(null);
  const rightWordRef = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    const outer = outerRef.current;
    const frame = frameRef.current;
    const leftW = leftWordRef.current;
    const rightW = rightWordRef.current;
    if (!outer || !frame || !leftW || !rightW) return;

    if (prefersReducedMotion()) {
      frame.style.transform = 'scale(1)';
      return;
    }

    let raf = 0;
    const update = () => {
      raf = 0;
      const r = outer.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const p = Math.min(1, Math.max(0, (vh * 0.96 - r.top) / (vh * 0.72)));
      const eased = 1 - Math.pow(1 - p, 3);
      const scale = 0.8 + eased * 0.2;
      const radius = 32 - eased * 12;
      const spread = (1 - eased) * 30;

      frame.style.transform = `scale(${scale.toFixed(4)})`;
      frame.style.borderRadius = `${radius.toFixed(1)}px`;
      leftW.style.transform = `translate3d(${spread.toFixed(1)}px, 0, 0)`;
      rightW.style.transform = `translate3d(${(-spread).toFixed(1)}px, 0, 0)`;
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div ref={outerRef} className="mx-auto mt-16 max-w-wrap">
      <button
        ref={frameRef}
        type="button"
        onClick={onPlay}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        aria-label="Play Showreel"
        className="group relative block aspect-video w-full overflow-hidden bg-dark text-white will-change-transform"
        style={{ borderRadius: '20px' }}
      >
        {videoSrc ? (
          <video
            src={videoSrc}
            poster={poster}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            className={`absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-brand ${
              hovered ? 'scale-[1.04]' : 'scale-100'
            }`}
            aria-hidden="true"
          />
        ) : poster ? (
          <img
            src={poster}
            alt=""
            loading="lazy"
            className={`absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-brand ${
              hovered ? 'scale-[1.04]' : 'scale-100'
            }`}
          />
        ) : (
          <div className="bg-footage absolute inset-0" aria-hidden="true" />
        )}

        <div
          className={`absolute inset-0 transition-colors duration-500 ease-brand ${
            hovered ? 'bg-dark/30' : 'bg-dark/45'
          }`}
          aria-hidden="true"
        />

        <div className="relative z-10 flex h-full items-center justify-center gap-4 px-6 sm:gap-8">
          <span
            ref={leftWordRef}
            className="select-none text-[clamp(32px,7vw,92px)] font-medium leading-none tracking-[-.04em] text-white will-change-transform"
          >
            PLAY
          </span>
          <span
            className={`grid h-14 w-20 place-items-center rounded-pill bg-white text-graphite transition-all duration-500 ease-brand sm:h-[70px] sm:w-[104px] ${
              hovered ? 'scale-110 bg-signal text-white' : ''
            }`}
          >
            <svg viewBox="0 0 20 20" className="ml-0.5 h-5 w-5 sm:h-6 sm:w-6" fill="currentColor" aria-hidden="true">
              <path d="M6 4l10 6-10 6z" />
            </svg>
          </span>
          <span
            ref={rightWordRef}
            className="select-none text-[clamp(32px,7vw,92px)] font-medium leading-none tracking-[-.04em] text-white will-change-transform"
          >
            REEL
          </span>
        </div>

        <div className="pointer-events-none absolute inset-x-6 bottom-4 z-10 flex items-center justify-between font-mono-brand text-[12px] text-white/60">
          <span>+</span>
          <span>+</span>
          <span className="text-[11px] uppercase tracking-[.16em]">4K · 120FPS · ONE TAKE</span>
          <span>+</span>
          <span>+</span>
        </div>
      </button>
    </div>
  );
}
