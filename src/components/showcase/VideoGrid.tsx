import { useEffect, useState, type MouseEvent } from 'react';
import Reveal from '../Reveal';
import Lightbox from './Lightbox';
import { COPY, PLACEHOLDER } from '../../lib/content';
import { REELS, REEL_FILTERS, type ReelClip } from '../../lib/showcase';
import { filledUrl, parseVideo, youtubeThumb } from '../../lib/media';

/**
 * Showreel & Video Grid (#0E1116): фильтры по категориям, чистый постер
 * в покое, зацикленное muted-превью при наведении, lightbox по клику.
 * Источник карточек — массив REELS (src/lib/showcase.ts).
 */
export default function VideoGrid() {
  const [filter, setFilter] = useState<string>('All');
  const [active, setActive] = useState<ReelClip | null>(null);

  // Модалка: Esc и блокировка скролла (как в Works)
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setActive(null);
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [active]);

  const clips = REELS.filter((c) => filter === 'All' || c.category === filter);

  // Hover-preview: играем/ставим на паузу без звука, возврат к постеру
  const startPreview = (e: MouseEvent<HTMLElement>) => {
    const el = e.currentTarget.querySelector('video');
    if (!el) return;
    // Если предыдущая загрузка упала (нет файла/сеть) — перезапускаем выбор источника
    if (el.error || el.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) el.load();
    el.currentTime = 0;
    void el.play().catch(() => undefined);
  };
  const stopPreview = (e: MouseEvent<HTMLElement>) => {
    const el = e.currentTarget.querySelector('video');
    if (!el) return;
    el.pause();
    el.currentTime = 0;
  };

  return (
    <section id="grid" className="sec bg-dark text-white">
      <div className="text-center">
        <Reveal><p className="tag">{COPY.showreel.tag}</p></Reveal>
        <Reveal d={1}><h2 className="h2 mt-2">{COPY.showreel.title}</h2></Reveal>
      </div>

      {/* Фильтры по категориям */}
      <Reveal d={2}>
        <div className="mt-10 flex flex-wrap justify-center gap-2" role="group" aria-label="Filters">
          {REEL_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`h-9 rounded-pill border px-4 text-sm transition-colors duration-300 ease-brand ${
                filter === f
                  ? 'border-signal bg-signal text-white'
                  : 'border-white/15 text-white/55 hover:border-white/40 hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </Reveal>

      {/* Сетка карточек */}
      <div className="mx-auto mt-12 grid max-w-wrap items-start gap-[14px] sm:grid-cols-2 lg:grid-cols-3">
        {clips.map((clip, i) => {
          const v = parseVideo(clip.video);
          const poster = filledUrl(clip.poster) ?? youtubeThumb(v);
          const file = v.kind === 'file' ? v : null;
          const playable = v.kind !== 'none';
          const vertical = clip.ratio === '9:16';
          const tag = clip.tag && clip.tag !== PLACEHOLDER ? clip.tag : clip.category;
          const duration = clip.duration || '—';

          const body = (
            <div
              className={`relative w-full overflow-hidden rounded-card bg-footage ${vertical ? 'aspect-[9/16]' : 'aspect-video'}`}
            >
              {poster && (
                <img
                  src={poster}
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-brand group-hover:scale-[1.03]"
                />
              )}
              {file && (
                <video
                  src={file.src}
                  muted
                  playsInline
                  loop
                  preload="none"
                  className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 ease-brand group-hover:opacity-100"
                />
              )}

              {/* Метаданные карточки: тег, длительность, оранжевый индикатор */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent px-4 pb-4 pt-12">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate font-mono-brand text-[11px] uppercase tracking-[.1em] text-white/85">{tag}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="font-mono-brand text-[11px] tabular-nums text-white/70">{duration}</span>
                    <span className={`h-1.5 w-1.5 rounded-full bg-signal ${file ? 'm-rec' : 'opacity-50'}`} aria-hidden="true" />
                  </span>
                </div>
              </div>

              {!playable && (
                <span
                  className="absolute left-4 top-4 rounded-pill bg-black/55 px-3 py-1 text-[11px] text-white/85 backdrop-blur"
                  data-admin-key={`reels.${clip.id}.video`}
                >
                  {PLACEHOLDER}
                </span>
              )}
            </div>
          );

          return (
            <Reveal key={clip.id} d={i % 3}>
              {playable ? (
                <button
                  type="button"
                  className="group block w-full text-left"
                  onClick={() => setActive(clip)}
                  onMouseEnter={startPreview}
                  onMouseLeave={stopPreview}
                  aria-label={`Play: ${tag}`}
                >
                  {body}
                </button>
              ) : (
                <div className="group" onMouseEnter={startPreview} onMouseLeave={stopPreview}>
                  {body}
                </div>
              )}
            </Reveal>
          );
        })}

        {clips.length === 0 && (
          <p className="col-span-full py-10 text-center text-white/50" data-admin-key="reels">
            {PLACEHOLDER}
          </p>
        )}
      </div>

      {active && <Lightbox clip={active} onClose={() => setActive(null)} />}
    </section>
  );
}
