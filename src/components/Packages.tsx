import Reveal from './Reveal';
import { LineReveal } from '../motion/ScrollChoreography';
import { LusionButton, RollText, ScrambleText, SplitText } from '../motion/TextMotion';
import { COPY } from '../lib/content';
import type { Package } from '../lib/types';

/** Flight plan: architectural motion rows with drawn hairlines and kinetic typography. */
export default function Packages({ packages, onSelect }: { packages: Package[]; onSelect: (name: string) => void }) {
  return (
    <section id="plans" className="sec bg-white">
      <div className="mx-auto max-w-wrap">
        <div className="flex flex-col justify-between gap-6 pb-14 md:flex-row md:items-end">
          <div>
            <p className="tag">
              <ScrambleText text={COPY.plans.tag} />
            </p>
            <h2 className="h2 mt-3">
              <SplitText text={COPY.plans.title} mode="chars" step={24} />
            </h2>
          </div>
          <p className="max-w-[340px] text-[15px] leading-relaxed text-ink-2">
            Three production formats built around a single uninterrupted flight.
          </p>
        </div>

        <LineReveal />
        {packages.map((p, i) => (
          <Reveal key={p.id} d={i}>
            <article className="l-roll-host group grid items-start gap-8 py-12 md:grid-cols-[0.9fr_1.15fr_0.75fr] md:items-center md:py-14">
              <div>
                <span className="font-mono-brand text-[12px] tracking-[.14em] text-ink-3 transition-colors duration-300 group-hover:text-signal">
                  <ScrambleText text={`0${i + 1}`} />
                </span>
                <h3 className="mt-2 text-[clamp(28px,3.4vw,44px)] font-medium leading-[1.04] tracking-[-.04em]">
                  <RollText text={p.name} perChar />
                </h3>
                {p.subtitle && <p className="mt-2 text-[14px] text-ink-3">{p.subtitle}</p>}
              </div>

              <div>
                {p.features.length > 0 && (
                  <ul className="flex flex-wrap gap-x-6 gap-y-2.5 text-[16px] text-ink">
                    {p.features.map((f) => (
                      <li key={f} className="inline-flex items-center gap-2.5">
                        <span className="h-[6px] w-[6px] rounded-full bg-signal" aria-hidden="true" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {p.description && <p className="mt-4 max-w-[440px] text-[15px] leading-relaxed text-ink-2">{p.description}</p>}
              </div>

              <div className="flex flex-col items-start gap-4 md:items-end md:text-right">
                <p className="text-[20px] font-semibold tracking-[-.025em]">{p.price_label}</p>
                <LusionButton type="button" variant="dark" onClick={() => onSelect(p.name)}>
                  {COPY.ctaLabel}
                </LusionButton>
              </div>
            </article>
            <LineReveal />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
