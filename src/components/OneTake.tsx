import { useLayoutEffect, useRef, useState } from 'react';
import { SplitText } from '../motion/TextMotion';
import { gsap } from '../motion/gsap';
import { isMotionDisabled } from '../motion/useInViewOnce';
import type { SiteSettings } from '../lib/types';

const FLIGHT_PATH =
  'M-40 470 C120 470 190 300 320 320 S470 520 590 430 S740 130 860 190 S990 320 1060 250';

const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');

/**
 * "One take." — pinned ScrollTrigger scene (pin + scrub):
 *   · the Signal Red flight path draws itself and drags a glowing drone dot,
 *   · live telemetry (timecode, altitude, speed) ticks with scroll progress,
 *   · the ember orb drifts across the stage while the headline settles and lifts,
 *   · the stage is pinned for 2.6 viewports of scrubbed storytelling.
 * Reduced motion / Skip → static fully-drawn frame, no pin.
 */
export default function OneTake({ settings }: { settings: SiteSettings }) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const glowRef = useRef<SVGCircleElement>(null);
  const orbRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const tcRef = useRef<HTMLSpanElement>(null);
  const altRef = useRef<HTMLSpanElement>(null);
  const spdRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);

  const [staticFrame] = useState(() => isMotionDisabled());

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const path = pathRef.current;
    const dot = dotRef.current;
    if (!section || !stage || !path || !dot) return;

    const len = path.getTotalLength();
    gsap.set(path, { strokeDasharray: len });

    const applyProgress = (value: number) => {
      const p = Math.min(1, Math.max(0, value));
      gsap.set(path, { strokeDashoffset: len * (1 - p) });
      const pt = path.getPointAtLength(len * Math.max(0.0001, p));
      dot.setAttribute('cx', pt.x.toFixed(1));
      dot.setAttribute('cy', pt.y.toFixed(1));
      if (glowRef.current) {
        glowRef.current.setAttribute('cx', pt.x.toFixed(1));
        glowRef.current.setAttribute('cy', pt.y.toFixed(1));
      }
      const s = p * 42;
      if (tcRef.current) tcRef.current.textContent = `00:00:${pad(s)}:${pad((s % 1) * 25)}`;
      if (altRef.current) altRef.current.textContent = `${Math.round(18 + p * 106)} M`;
      if (spdRef.current) spdRef.current.textContent = `${(12 + Math.sin(p * Math.PI) * 9.4).toFixed(1)} M/S`;
    };

    if (isMotionDisabled()) {
      applyProgress(1);
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: '+=260%',
          pin: stage,
          scrub: 0.8,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => applyProgress(self.progress),
        },
      });

      if (titleRef.current) {
        tl.fromTo(
          titleRef.current,
          { yPercent: 30, scale: 0.9, opacity: 0 },
          { yPercent: 0, scale: 1, opacity: 1, duration: 0.28, ease: 'amOut' },
          0,
        ).to(titleRef.current, { yPercent: -12, scale: 1.06, duration: 0.72, ease: 'none' }, 0.28);
      }
      if (orbRef.current) {
        tl.fromTo(
          orbRef.current,
          { xPercent: -34, yPercent: 12, scale: 0.78 },
          { xPercent: 28, yPercent: -16, scale: 1.18, duration: 1 },
          0,
        );
      }
      if (hintRef.current) {
        tl.fromTo(hintRef.current, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.14, ease: 'amOut' }, 0.04).to(
          hintRef.current,
          { opacity: 0, duration: 0.12 },
          0.86,
        );
      }
    }, section);

    applyProgress(0);
    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative bg-dark"
      data-scroll-align="top"
      aria-label={settings.onetake_title}
    >
      <div ref={stageRef} className="am-ot-stage relative h-[100svh] overflow-hidden bg-dark text-white">
        <div className="bg-footage absolute inset-0" aria-hidden="true" />
        <div ref={orbRef} className="am-ot-orb will-change-transform" aria-hidden="true" />
        <div className="am-ot-grid" aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-to-t from-dark/90 via-dark/15 to-dark/45" aria-hidden="true" />

        {/* HUD: timecode + scene label */}
        <span className="hud left-7">
          <b />
          <span ref={tcRef}>{staticFrame ? '00:00:42:00' : '00:00:00:00'}</span>
        </span>
        <span className="hud right-7">ONE TAKE</span>

        {/* Live telemetry column */}
        <div className="am-ot-telemetry">
          <span>
            ALT <b ref={altRef}>{staticFrame ? '124 M' : '18 M'}</b>
          </span>
          <span>
            SPD <b ref={spdRef}>{staticFrame ? '12.0 M/S' : '12.0 M/S'}</b>
          </span>
          <span>
            CAM <b>A7S III · 24MM</b>
          </span>
        </div>

        {/* Scrubbed flight path */}
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 1000 600"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <path d={FLIGHT_PATH} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={1.2} />
          <path ref={pathRef} d={FLIGHT_PATH} fill="none" stroke="#F43B39" strokeWidth={3} strokeLinecap="round" />
          <circle ref={glowRef} r={26} fill="rgba(244,59,57,0.16)" />
          <circle ref={dotRef} r={7} fill="#F43B39" />
        </svg>

        {/* Kinetic headline */}
        <div className="absolute inset-x-[22px] bottom-[11vh] z-[2] text-center">
          <div ref={titleRef} className="will-change-transform">
            <h2 className="h2">
              <SplitText text={settings.onetake_title} mode="chars" step={24} />
            </h2>
            <p className="lead mx-auto mt-5 max-w-[660px] text-white/70">
              <SplitText text={settings.onetake_text} delay={140} step={28} />
            </p>
          </div>
        </div>

        <div
          ref={hintRef}
          className="absolute bottom-6 left-1/2 z-[2] -translate-x-1/2 whitespace-nowrap font-mono-brand text-[10px] uppercase tracking-[.26em] text-white/40"
        >
          Keep scrolling · one continuous take
        </div>
      </div>
    </section>
  );
}
