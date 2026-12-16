import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { gsap } from './gsap';
import { isMotionDisabled } from './useInViewOnce';

/**
 * Minimal vertical scroll-progress rail pinned to the right edge.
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
 * Masked clip-path + inner zoom-settle reveal driven by GSAP ScrollTrigger.
 * The container opens from `inset(16% 0 0 0 round 24px)` while the media
 * inside settles from 1.16 → 1 — a counter-zoom that reads as a camera settle.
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
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || isMotionDisabled()) return;
    const inner = el.querySelector<HTMLElement>('.l-media-reveal-inner');

    const ctx = gsap.context(() => {
      const trigger = { trigger: el, start: 'top 90%', once: true };
      gsap.fromTo(
        el,
        { clipPath: 'inset(18% 0% 0% 0% round 26px)', y: 48, opacity: 0 },
        {
          clipPath: 'inset(0% 0% 0% 0% round 20px)',
          y: 0,
          opacity: 1,
          duration: 1.3,
          ease: 'amOut',
          delay: delay / 1000,
          scrollTrigger: trigger,
        },
      );
      if (inner) {
        gsap.fromTo(
          inner,
          { scale: 1.18 },
          { scale: 1, duration: 1.8, ease: 'amOut', delay: delay / 1000, scrollTrigger: { ...trigger } },
        );
      }
    }, el);

    return () => ctx.revert();
  }, [delay]);

  return (
    <div ref={ref} className={`l-media-reveal ${className}`.trim()}>
      <div className="l-media-reveal-inner">{children}</div>
    </div>
  );
}

/**
 * Animated 1px hairline divider that draws left-to-right on viewport entry.
 */
export function LineReveal({ className = '', tone = 'light' }: { className?: string; tone?: 'light' | 'dark' }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || isMotionDisabled()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 1.35,
          ease: 'amOut',
          transformOrigin: 'left center',
          scrollTrigger: { trigger: el, start: 'top 95%', once: true },
        },
      );
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`l-line-draw ${tone === 'dark' ? 'bg-white/15' : 'bg-line'} ${className}`.trim()}
    />
  );
}

/**
 * Bold Signal Red ribbon that draws behind display typography, scrubbed by scroll.
 */
export function ScrollRibbon({ className = '' }: { className?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const path = pathRef.current;
    if (!wrap || !path) return;

    const len = path.getTotalLength();
    gsap.set(path, { strokeDasharray: len });

    if (isMotionDisabled()) {
      gsap.set(path, { strokeDashoffset: 0 });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        path,
        { strokeDashoffset: len },
        {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: { trigger: wrap, start: 'top 92%', end: 'bottom 58%', scrub: 0.7 },
        },
      );
    }, wrap);

    return () => ctx.revert();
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
 * Scroll-expanding "PLAY [>] REEL" centerpiece, scrubbed by ScrollTrigger:
 * the frame scales 0.86 → 1 and its clip-path rounds off while the words
 * spread outward from the central play pill.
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

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const frame = frameRef.current;
    const leftW = leftWordRef.current;
    const rightW = rightWordRef.current;
    if (!outer || !frame || !leftW || !rightW) return;
    if (isMotionDisabled()) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: outer,
          start: 'top 94%',
          end: 'top 24%',
          scrub: 0.8,
          invalidateOnRefresh: true,
        },
      });
      tl.fromTo(
        frame,
        { scale: 0.86, clipPath: 'inset(0% round 34px)' },
        { scale: 1, clipPath: 'inset(0% round 20px)', duration: 1 },
        0,
      )
        .fromTo(leftW, { x: 30 }, { x: 0, duration: 1 }, 0)
        .fromTo(rightW, { x: -30 }, { x: 0, duration: 1 }, 0);
    }, outer);

    return () => ctx.revert();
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
        className="group relative block aspect-video w-full overflow-hidden rounded-[20px] bg-dark text-white will-change-transform"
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
              hovered ? 'scale-[1.05]' : 'scale-100'
            }`}
            aria-hidden="true"
          />
        ) : poster ? (
          <img
            src={poster}
            alt=""
            loading="lazy"
            className={`absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-brand ${
              hovered ? 'scale-[1.05]' : 'scale-100'
            }`}
          />
        ) : (
          <div className="bg-footage absolute inset-0" aria-hidden="true" />
        )}

        <div
          className={`absolute inset-0 transition-colors duration-500 ease-brand ${
            hovered ? 'bg-dark/25' : 'bg-dark/45'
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
