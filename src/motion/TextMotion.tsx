import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { gsap } from './gsap';
import { isMotionDisabled, useInViewOnce } from './useInViewOnce';

/**
 * Kinetic SplitText reveal powered by GSAP.
 * Words / characters rise out of overflow-hidden masks: translateY(118%) →
 * 0 with a slight skew + rotate on entry, staggered with the house curve
 * cubic-bezier(0.16, 1, 0.3, 1) (`amOut`). No fade-in, no linear easing.
 */
export function SplitText({
  text,
  mode = 'words',
  delay = 0,
  step,
  active,
  className = '',
}: {
  text: string;
  mode?: 'words' | 'chars';
  delay?: number;
  step?: number;
  /** Optional external trigger (e.g. synced with preloader curtain). */
  active?: boolean;
  className?: string;
}) {
  const { ref, inView } = useInViewOnce<HTMLSpanElement>(0.12);
  const shown = active !== undefined ? active : inView;
  const tokens = mode === 'chars' ? Array.from(text) : text.split(' ');
  const staggerS = (step ?? (mode === 'chars' ? 24 : 52)) / 1000;
  const delayS = delay / 1000;

  // Initial masked state (GSAP owns the inline transform; CSS only masks).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const inners = Array.from(el.querySelectorAll<HTMLElement>('.l-split-inner'));
    if (inners.length === 0) return;
    if (isMotionDisabled()) {
      gsap.set(inners, { clearProps: 'all' });
      return;
    }
    gsap.set(inners, {
      yPercent: 118,
      skewY: mode === 'chars' ? 5 : 3,
      rotate: mode === 'words' ? 1.6 : 0,
      opacity: 0,
      transformOrigin: '0% 100%',
    });
  }, [text, mode, ref]);

  useEffect(() => {
    if (!shown) return;
    const el = ref.current;
    if (!el) return;
    const inners = Array.from(el.querySelectorAll<HTMLElement>('.l-split-inner'));
    if (inners.length === 0 || isMotionDisabled()) return;

    const tween = gsap.to(inners, {
      yPercent: 0,
      skewY: 0,
      rotate: 0,
      opacity: 1,
      duration: mode === 'chars' ? 1.05 : 1.2,
      ease: 'amOut',
      stagger: staggerS,
      delay: delayS,
      overwrite: 'auto',
      onComplete: () => gsap.set(inners, { clearProps: 'transform,skewY,rotate,opacity' }),
    });
    return () => {
      tween.kill();
    };
  }, [shown, text, mode, staggerS, delayS, ref]);

  return (
    <span ref={ref} className={`l-split ${shown ? 'is-in' : ''} ${className}`.trim()}>
      {tokens.map((tok, i) => (
        <span key={`${tok}-${i}`} className="l-split-mask">
          <span className="l-split-inner" style={{ '--l-delay': `${delay + i * (step ?? (mode === 'chars' ? 24 : 52))}ms` } as CSSProperties}>
            {tok === ' ' ? '\u00A0' : tok}
            {mode === 'words' && i < tokens.length - 1 ? '\u00A0' : ''}
          </span>
        </span>
      ))}
    </span>
  );
}

const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+-*';

/**
 * Scramble / Decode label (e.g. category tags above work cards).
 * Decodes from random glyphs into the real text left-to-right on viewport entry.
 */
export function ScrambleText({
  text,
  className = '',
  duration = 440,
}: {
  text: string;
  className?: string;
  duration?: number;
}) {
  const { ref, inView } = useInViewOnce<HTMLSpanElement>(0.15);
  const [display, setDisplay] = useState(text);
  const hasPlayed = useRef(false);

  const runScramble = useCallback(() => {
    if (isMotionDisabled() || !text) {
      setDisplay(text);
      return;
    }
    const start = performance.now();
    const len = text.length;
    let frame = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const locked = Math.floor(p * len);
      let out = '';
      for (let i = 0; i < len; i++) {
        const ch = text[i];
        if (i < locked || ch === ' ' || ch === '\u00b7' || ch === '\u2022') {
          out += ch;
        } else {
          out += SCRAMBLE_GLYPHS[(Math.floor(now / 36) + i * 7) % SCRAMBLE_GLYPHS.length];
        }
      }
      setDisplay(out);
      if (p < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        setDisplay(text);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, duration]);

  useEffect(() => {
    if (!inView || hasPlayed.current) return;
    hasPlayed.current = true;
    return runScramble();
  }, [inView, runScramble]);

  return (
    <span ref={ref} className={className}>
      {display}
    </span>
  );
}

/**
 * Slot-roll hover text: two stacked text layers inside an overflow mask.
 * Wrap inside any parent with class `.l-roll-host` (or hover directly).
 * With `perChar`, each character cascades in a smooth wave.
 */
export function RollText({
  text,
  perChar = false,
  className = '',
}: {
  text: string;
  perChar?: boolean;
  className?: string;
}) {
  if (perChar) {
    const chars = Array.from(text);
    return (
      <span className={`l-roll l-roll--chars ${className}`.trim()} aria-label={text}>
        {chars.map((ch, i) => (
          <span key={`${ch}-${i}`} className="l-roll-ch" style={{ '--ci': i } as CSSProperties} aria-hidden="true">
            <span className="l-roll-top">{ch === ' ' ? '\u00A0' : ch}</span>
            <span className="l-roll-bot">{ch === ' ' ? '\u00A0' : ch}</span>
          </span>
        ))}
      </span>
    );
  }

  return (
    <span className={`l-roll ${className}`.trim()}>
      <span className="l-roll-top">{text}</span>
      <span className="l-roll-bot" aria-hidden="true">
        {text}
      </span>
    </span>
  );
}

interface LusionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: string;
  variant?: 'dark' | 'light' | 'ghost';
  size?: 'md' | 'sm';
  dot?: boolean;
  icon?: ReactNode;
}

/**
 * Signature pill button: magnetic hover (pointer-attracted via GSAP quickTo),
 * pointer-following spotlight (`--mx/--my`), Signal Red dot → arrow morph and
 * vertical slot-roll label. All motion respects reduced motion.
 */
export function LusionButton({
  children,
  variant = 'dark',
  size = 'md',
  dot = true,
  className = '',
  ...rest
}: LusionButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (isMotionDisabled() || !window.matchMedia('(pointer: fine)').matches) return;

    const xTo = gsap.quickTo(el, 'x', { duration: 0.55, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.55, ease: 'power3.out' });
    // `scale` is a split/special property — quickTo cannot reset it, so it is tweened directly.
    const scaleTo = (value: number, duration = 0.45) =>
      gsap.to(el, { scale: value, duration, ease: 'power3.out', overwrite: 'auto' });

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const relX = e.clientX - r.left;
      const relY = e.clientY - r.top;
      el.style.setProperty('--mx', `${relX.toFixed(1)}px`);
      el.style.setProperty('--my', `${relY.toFixed(1)}px`);
      xTo((relX - r.width / 2) * 0.34);
      yTo((relY - r.height / 2) * 0.52);
    };
    const onEnter = () => {
      scaleTo(1.045);
      el.style.setProperty('--spot', '1');
    };
    const onLeave = () => {
      xTo(0);
      yTo(0);
      scaleTo(1);
      el.style.setProperty('--spot', '0');
    };
    const onDown = () => scaleTo(0.955, 0.25);
    const onUp = () => scaleTo(1.045, 0.3);

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerenter', onEnter);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onLeave);

    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onLeave);
      gsap.killTweensOf(el);
      gsap.set(el, { clearProps: 'transform' });
      el.style.removeProperty('--mx');
      el.style.removeProperty('--my');
      el.style.removeProperty('--spot');
    };
  }, []);

  const variantCls =
    variant === 'light'
      ? 'l-btn-light'
      : variant === 'ghost'
        ? 'l-btn-ghost'
        : 'l-btn-dark';
  const sizeCls = size === 'sm' ? 'l-btn-sm' : '';

  return (
    <button
      ref={ref}
      className={`l-btn l-roll-host ${variantCls} ${sizeCls} ${className}`.trim()}
      {...rest}
    >
      <span className="l-btn-spot" aria-hidden="true" />
      {dot && <span className="l-btn-dot" aria-hidden="true" />}
      <RollText text={children} />
      <span className="l-btn-arrow" aria-hidden="true">
        <svg viewBox="0 0 14 14" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2.5 7h9M8 3.5L11.5 7 8 10.5" />
        </svg>
      </span>
    </button>
  );
}
