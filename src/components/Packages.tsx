import Reveal from './Reveal';
import { COPY } from '../lib/content';
import type { Package } from '../lib/types';

/** Flight plan → The package. Цены — из базы (в брендбуке не утверждены). */
export default function Packages({ packages, onSelect }: { packages: Package[]; onSelect: (name: string) => void }) {
  return (
    <section id="plans" className="sec alt">
      <div className="text-center">
        <Reveal><p className="tag">{COPY.plans.tag}</p></Reveal>
        <Reveal d={1}><h2 className="h2 mt-2">{COPY.plans.title}</h2></Reveal>
      </div>

      <div className="mx-auto mt-[90px] grid max-w-wrap gap-[14px] md:grid-cols-3">
        {packages.map((p, i) => (
          <Reveal key={p.id} d={i}>
            <article className="flex h-full min-h-[440px] flex-col justify-between rounded-panel bg-white p-10 shadow-[0_20px_60px_rgba(14,17,22,.06)]">
              <div>
                {p.subtitle && <p className="tag">{p.subtitle}</p>}
                <h3 className="mt-3 text-[clamp(30px,3vw,40px)] font-bold leading-[1.05] tracking-[-.04em]">{p.name}</h3>
                {p.features.length > 0 && (
                  <ul className="mt-7 grid gap-3 text-[17px]">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-center gap-3">
                        <span className="h-[7px] w-[7px] flex-none rounded-full bg-signal" aria-hidden="true" />
                        {f}
                      </li>
                    ))}
                  </ul>
                )}
                {p.description && <p className="mt-6 text-[15px] text-ink-2">{p.description}</p>}
              </div>
              <div className="mt-10">
                <p className="text-[21px] font-semibold tracking-[-.025em]">{p.price_label}</p>
                <button type="button" className="btn btn-dark mt-5 w-full" onClick={() => onSelect(p.name)}>
                  {COPY.ctaLabel}
                </button>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
