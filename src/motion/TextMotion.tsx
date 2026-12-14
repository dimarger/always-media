import { useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { prefersReducedMotion, useInViewOnce } from './useInViewOnce';

/**
 * Lusion-style SplitText reveal: words or characters slide upward out of
 * overflow-hidden baseline masks with subtle rotation and elastic ease-out-expo.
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
  const staggerMs = step ?? (mode === 'chars' ? 24 : 52);

  return (
    <span ref={ref} className={`l-split ${shown ? 'is-in' : ''} ${className}`.trim()}>
      {tokens.map((tok, i) => (
        <span key={`${tok}-${i}`} className="l-split-mask">
          <span
            className="l-split-inner"
            style={{ '--l-delay': `${delay + i * staggerMs}ms` } as CSSProperties}
          >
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
 * Lusion-style Scramble / Decode label (e.g. category tags above work cards).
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
    if (prefersReducedMotion() || !text) {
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
 * Lusion slot-roll hover text: two stacked text layers inside an overflow mask.
 * Wrap inside any parent with class `.l-roll-host` (or hover directly).
 * With `perChar`, each character cascades in a smooth wave like Lusion project titles.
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
 * Signature Lusion pill button with animated Signal Red / crisp dot-to-arrow morph
 * and vertical slot-roll label on hover.
 */
export function LusionButton({
  children,
  variant = 'dark',
  size = 'md',
  dot = true,
  className = '',
  ...rest
}: LusionButtonProps) {
  const variantCls =
    variant === 'light'
      ? 'l-btn-light'
      : variant === 'ghost'
        ? 'l-btn-ghost'
        : 'l-btn-dark';
  const sizeCls = size === 'sm' ? 'l-btn-sm' : '';

  return (
    <button
      className={`l-btn l-roll-host ${variantCls} ${sizeCls} ${className}`.trim()}
      {...rest}
    >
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
