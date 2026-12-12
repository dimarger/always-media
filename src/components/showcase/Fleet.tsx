import Reveal from '../Reveal';
import { COPY } from '../../lib/content';
import { FLEET } from '../../lib/showcase';

/**
 * Fleet & Capabilities (#14171C): 3 карточки парка дронов — акцент на
 * результате для клиента, 3 моноширинных параметра и слот примера
 * сценария из /admin. Контент — массив FLEET (src/lib/showcase.ts).
 */
export default function Fleet() {
  return (
    <section id="fleet" className="sec bg-graphite text-white">
      <div className="text-center">
        <Reveal><p className="tag">{COPY.fleet.tag}</p></Reveal>
        <Reveal d={1}><h2 className="h2 mt-2">{COPY.fleet.title}</h2></Reveal>
      </div>

      <div className="mx-auto mt-[90px] grid max-w-wrap gap-[14px] md:grid-cols-3">
        {FLEET.map((unit, i) => (
          <Reveal key={unit.id} d={i}>
            <article className="flex h-full flex-col rounded-panel border border-white/10 bg-white/[0.04] p-9 sm:p-10">
              <h3 className="text-[clamp(24px,2.4vw,30px)] font-bold leading-[1.1] tracking-[-.035em]">{unit.name}</h3>
              <p className="mt-4 text-[15px] leading-relaxed text-white/65">{unit.text}</p>

              <ul className="mt-7">
                {unit.params.map((p) => (
                  <li
                    key={p}
                    className="border-t border-white/10 py-2.5 font-mono-brand text-[12px] tracking-[.08em] text-white/55"
                  >
                    {p}
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-7">
                <p className="bp-small !text-white/35">Example scenario</p>
                <p className="mt-2 text-[15px] text-white/45" data-admin-key={`fleet.${unit.id}.example`}>
                  {unit.example}
                </p>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
