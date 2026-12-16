import { useLayoutEffect, useRef } from 'react';
import { LusionButton, RollText, ScrambleText, SplitText } from '../motion/TextMotion';
import { gsap } from '../motion/gsap';
import { isMotionDisabled } from '../motion/useInViewOnce';
import { COPY } from '../lib/content';
import type { Package } from '../lib/types';

/**
 * "Flight plan." — pinned horizontal scroll scene (desktop) / stacked cards (mobile).
 *
 * ScrollTrigger pins the stage and scrubs the track horizontally by
 * `track.scrollWidth − viewport`. A live counter (01 / 03) follows progress.
 * Under reduced motion or on narrow screens the panels simply stack vertically.
 */
export default function Packages({ packages, onSelect }: { packages: Package[]; onSelect: (name: string) => void }) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const count = packages.length;

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!section || !stage || !track || isMotionDisabled()) return;

    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
      const panels = Array.from(track.querySelectorAll<HTMLElement>('[data-plan-panel]'));
      const total = Math.max(1, panels.length);

      const setCounter = (p: number) => {
        if (!counterRef.current) return;
        const idx = Math.min(total - 1, Math.floor(p * total * 0.9999));
        counterRef.current.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      };

      const tween = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: () => `+=${Math.max(1, distance())}`,
          pin: stage,
          scrub: 0.7,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => setCounter(self.progress),
        },
      });
      setCounter(0);

      return () => {
        tween.kill();
      };
    });

    return () => mm.revert();
  }, [count]);

  return (
    <section id="plans" ref={sectionRef} data-scroll-align="top" className="relative bg-white">
      <div ref={stageRef} className="am-plans-stage relative overflow-hidden bg-white">
        <div className="am-plans-head mx-auto w-full max-w-wrap px-[22px]">
          <div className="flex items-end justify-between gap-6">
            <div>
              <p className="tag">
                <ScrambleText text={COPY.plans.tag} />
              </p>
              <h2 className="h2 mt-3">
                <SplitText text={COPY.plans.title} mode="chars" step={24} />
              </h2>
            </div>
            <div className="hidden flex-col items-end gap-2 md:flex">
              <span ref={counterRef} className="font-mono-brand text-[12px] tracking-[.2em] text-ink-3">
                01 / {String(Math.max(1, count)).padStart(2, '0')}
              </span>
              <span className="font-mono-brand text-[10px] uppercase tracking-[.24em] text-ink-2">
                Scroll <i aria-hidden="true">→</i>
              </span>
            </div>
          </div>
        </div>

        <div ref={trackRef} className="am-plans-track">
          {packages.map((p, i) => (
            <article key={p.id} data-plan-panel className="am-plan l-roll-host group">
              <span className="am-plan-wm" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div className="am-plan-top">
                <span className="font-mono-brand text-[12px] tracking-[.16em] text-ink-3 transition-colors duration-300 group-hover:text-signal">
                  <ScrambleText text={`0${i + 1}`} />
                </span>
                <span className="font-mono-brand text-[10px] uppercase tracking-[.2em] text-ink-3">
                  {p.subtitle || 'Flight plan'}
                </span>
              </div>

              <h3 className="am-plan-name">
                <RollText text={p.name} perChar />
              </h3>

              {p.description && (
                <p className="mt-4 max-w-[440px] text-[15px] leading-relaxed text-ink-2">{p.description}</p>
              )}

              {p.features.length > 0 && (
                <ul className="mt-7 flex flex-wrap gap-2.5">
                  {p.features.map((f) => (
                    <li key={f} className="am-plan-chip">
                      <span className="h-[6px] w-[6px] rounded-full bg-signal" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="am-plan-foot">
                <p className="text-[20px] font-semibold tracking-[-.025em]">{p.price_label}</p>
                <LusionButton type="button" variant="dark" onClick={() => onSelect(p.name)}>
                  {COPY.ctaLabel}
                </LusionButton>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
