import Reveal from '../Reveal';
import { COPY } from '../../lib/content';
import { COMPLIANCE } from '../../lib/showcase';

/**
 * Compliance & Safety (#F6F7F9): спокойный блок доверия с тонкой
 * 1px-сеткой. Контент — массив COMPLIANCE (src/lib/showcase.ts).
 */
export default function Compliance() {
  return (
    <section className="sec alt">
      <div className="text-center">
        <Reveal><p className="tag">{COPY.compliance.tag}</p></Reveal>
        <Reveal d={1}><h2 className="h2 mt-2">{COPY.compliance.title}</h2></Reveal>
      </div>

      <div className="mx-auto mt-[70px] grid max-w-wrap border-l border-t border-line sm:grid-cols-2">
        {COMPLIANCE.map((item, i) => (
          <Reveal key={item.id} d={i}>
            <div className="h-full border-b border-r border-line px-8 py-9 sm:px-10 sm:py-11" data-admin-key={`compliance.${item.id}.text`}>
              <p className="font-mono-brand text-[12px] tracking-[.14em] text-ink-3">{String(i + 1).padStart(2, '0')}</p>
              <h3 className="mt-4 text-[21px] font-semibold tracking-[-.025em]">{item.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{item.text}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
