import { useEffect, useState } from 'react';
import Reveal from './Reveal';
import VideoPlayer from './VideoPlayer';
import { COPY } from '../lib/content';
import { filledUrl, parseVideo, youtubeThumb } from '../lib/media';
import type { Project, SiteSettings } from '../lib/types';

/** Departures → New work: шоурил + сетка роликов из таблицы projects. */
export default function Works({ settings, projects }: { settings: SiteSettings; projects: Project[] }) {
  const [active, setActive] = useState<Project | null>(null);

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

  return (
    <section id="work" className="sec">
      <div className="text-center">
        <Reveal><p className="tag">{COPY.work.tag}</p></Reveal>
        <Reveal d={1}><h2 className="h2 mt-2">{COPY.work.title}</h2></Reveal>
      </div>

      <Reveal className="mx-auto mt-[90px] max-w-wrap">
        <VideoPlayer url={settings.showreel_url} poster={settings.showreel_poster_url} title="Showreel" />
      </Reveal>

      <div className="mx-auto mt-14 grid max-w-wrap gap-[14px] sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p, i) => {
          const v = parseVideo(p.video_url);
          const thumb = filledUrl(p.poster_url) ?? youtubeThumb(v);
          return (
            <Reveal key={p.id} d={i % 3}>
              <button
                type="button"
                onClick={() => setActive(p)}
                className="group block w-full text-left"
                aria-label={`Play: ${p.title}`}
              >
                <div className="bg-footage relative aspect-video overflow-hidden rounded-card">
                  {thumb ? (
                    <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 ease-brand group-hover:scale-[1.03]" />
                  ) : v.kind === 'file' ? (
                    <video src={v.src} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                  ) : null}
                  <span className="absolute bottom-4 left-4 grid h-11 w-11 place-items-center rounded-full bg-white/90 text-graphite transition-transform duration-500 ease-brand group-hover:scale-110">
                    <svg viewBox="0 0 20 20" className="ml-0.5 h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M6 4l10 6-10 6z" /></svg>
                  </span>
                </div>
                <div className="mt-4">
                  {p.category && <p className="tag">{p.category}</p>}
                  <p className="mt-1 text-[21px] font-semibold tracking-[-.025em]">{p.title}</p>
                  {p.client && <p className="text-[15px] text-ink-2">{p.client}</p>}
                </div>
              </button>
            </Reveal>
          );
        })}
      </div>

      {active && (
        <div
          className="fixed inset-0 z-[70] grid place-items-center bg-dark/90 p-4 backdrop-blur"
          role="dialog"
          aria-modal="true"
          aria-label={active.title}
          onClick={() => setActive(null)}
        >
          <div className="enter w-full max-w-[1080px]" onClick={(e) => e.stopPropagation()}>
            <VideoPlayer url={active.video_url} poster={active.poster_url} title={active.title} autoPlay />
            <div className="mt-5 flex items-start justify-between gap-6 text-white">
              <div>
                <p className="text-[21px] font-semibold">{active.title}</p>
                {active.client && <p className="text-white/60">{active.client}</p>}
                {active.description && <p className="mt-3 max-w-[680px] text-white/75">{active.description}</p>}
              </div>
              <button type="button" className="btn btn-light btn-sm" onClick={() => setActive(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
