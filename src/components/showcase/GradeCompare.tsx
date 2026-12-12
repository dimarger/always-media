import { useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import Reveal from '../Reveal';
import { COPY } from '../../lib/content';
import { COMPARE } from '../../lib/showcase';
import { filledUrl } from '../../lib/media';

/**
 * Интерактивная шторка «До / После» (#F6F7F9): один кадр, два слоя
 * CSS-фильтрации — слева плоский D-Log, справа финальный грейд.
 * Перетаскивание мышью и тачем (pointer events), стрелки с клавиатуры,
 * бегунок и подписи — signal #F43B39 и моноширинный шрифт бренда.
 */
export default function GradeCompare() {
  const [pos, setPos] = useState(50); // положение шторки, %
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const image = filledUrl(COMPARE.image);
  const imgStyle = image
    ? { backgroundImage: `url(${image})`, backgroundSize: 'cover', backgroundPosition: 'center' as const }
    : undefined;

  const setFromClientX = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const p = ((clientX - r.left) / r.width) * 100;
    setPos(Math.min(100, Math.max(0, p)));
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    setFromClientX(e.clientX);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging.current) setFromClientX(e.clientX);
  };
  const onPointerUp = () => {
    dragging.current = false;
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPos((p) => Math.max(0, p - step));
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPos((p) => Math.min(100, p + step));
    }
  };

  return (
    <section className="sec alt">
      <div className="text-center">
        <Reveal><p className="tag">{COPY.grade.tag}</p></Reveal>
        <Reveal d={1}><h2 className="h2 mt-2">{COPY.grade.title}</h2></Reveal>
      </div>

      <Reveal d={2}>
        <div className="mx-auto mt-[70px] max-w-wrap">
          <div
            ref={ref}
            role="slider"
            tabIndex={0}
            aria-label={`${COMPARE.raw} vs ${COMPARE.grade}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pos)}
            className="relative aspect-video w-full cursor-ew-resize select-none overflow-hidden rounded-panel bg-footage"
            style={{ touchAction: 'pan-y' }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          >
            {/* Справа: финальный грейд (базовый слой) */}
            <div
              className="absolute inset-0 bg-footage"
              style={{ ...imgStyle, filter: 'saturate(1.18) contrast(1.06)' }}
              aria-hidden="true"
            />
            {/* Слева: плоский D-Log, обрезанный шторкой */}
            <div
              className="absolute inset-0 bg-footage"
              style={{
                ...imgStyle,
                clipPath: `inset(0 ${100 - pos}% 0 0)`,
                filter: 'saturate(.3) contrast(.82) brightness(1.12)',
              }}
              aria-hidden="true"
            />

            {/* Телеметрические подписи в углах */}
            <span className="pointer-events-none absolute bottom-4 left-4 rounded-pill bg-black/45 px-3 py-1.5 font-mono-brand text-[11px] tracking-[.08em] text-white/90 backdrop-blur">
              <span className="hidden sm:inline">{COMPARE.raw}</span>
              <span className="sm:hidden">{COMPARE.rawShort}</span>
            </span>
            <span className="pointer-events-none absolute bottom-4 right-4 rounded-pill bg-black/45 px-3 py-1.5 font-mono-brand text-[11px] tracking-[.08em] text-white/90 backdrop-blur">
              <span className="hidden sm:inline">{COMPARE.grade}</span>
              <span className="sm:hidden">{COMPARE.gradeShort}</span>
            </span>

            {/* Разделительная линия с бегунком #F43B39 */}
            <div className="pointer-events-none absolute inset-y-0 w-[2px] bg-white/85" style={{ left: `${pos}%` }} aria-hidden="true">
              <span className="absolute left-1/2 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-signal text-white shadow-[0_8px_24px_rgba(14,17,22,.35)]">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 8l-4 4 4 4M14 8l4 4-4 4" />
                </svg>
              </span>
            </div>
          </div>

          <p className="mt-4 text-center font-mono-brand text-[12px] uppercase tracking-[.12em] text-ink-3">
            Drag to compare · ← →
          </p>
        </div>
      </Reveal>
    </section>
  );
}
