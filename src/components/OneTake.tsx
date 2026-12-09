import { useEffect, useRef, useState } from 'react';
import type { SiteSettings } from '../lib/types';

/** Раздел «One take» из брендинг.html: траектория полёта рисуется при скролле. */
export default function OneTake({ settings }: { settings: SiteSettings }) {
  const sectionRef = useRef<HTMLElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const [tc, setTc] = useState('00:00:00:00');

  useEffect(() => {
    const section = sectionRef.current;
    const path = pathRef.current;
    const dot = dotRef.current;
    if (!section || !path || !dot) return;
    const len = path.getTotalLength();
    path.style.strokeDasharray = String(len);
    const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');

    let ticking = false;
    const update = () => {
      ticking = false;
      const r = section.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight)));
      path.style.strokeDashoffset = String(len * (1 - p));
      const pt = path.getPointAtLength(len * Math.max(0.001, p));
      dot.setAttribute('cx', String(pt.x));
      dot.setAttribute('cy', String(pt.y));
      const s = p * 42;
      setTc(`00:00:${pad(s)}:${pad((s % 1) * 25)}`);
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <section ref={sectionRef} className="relative h-[260vh] bg-dark" aria-label={settings.onetake_title}>
      <div className="bg-footage sticky top-0 h-[100svh] overflow-hidden text-white">
        <div className="absolute inset-0 bg-gradient-to-t from-dark/85 to-dark/15" />
        <span className="hud left-7">
          <b />
          <span>{tc}</span>
        </span>
        <span className="hud right-7">ONE TAKE</span>
        <svg className="absolute inset-0 z-[1] h-full w-full" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path
            ref={pathRef}
            d="M-40 470 C120 470 190 300 320 320 S470 520 590 430 S740 130 860 190 S990 320 1060 250"
            fill="none"
            stroke="#FF5A1F"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <circle ref={dotRef} r={7} fill="#FF5A1F" />
        </svg>
        <div className="absolute inset-x-[22px] bottom-[14vh] z-[2] text-center">
          <h2 className="h2">{settings.onetake_title}</h2>
          <p className="lead mx-auto mt-5 max-w-[680px] text-white/70">{settings.onetake_text}</p>
        </div>
      </div>
    </section>
  );
}
