import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header, { type HeaderLink } from '../components/Header';
import Footer from '../components/Footer';
import BrandLogo from '../components/BrandLogo';
import Reveal from '../components/Reveal';
import VideoPlayer from '../components/VideoPlayer';
import { COPY, PLACEHOLDER } from '../lib/content';
import { filledUrl, parseVideo, youtubeThumb } from '../lib/media';
import { useHebrewFont, useSiteData } from '../hooks/useSiteData';
import type { Project } from '../lib/types';

const WORK_LINKS: HeaderLink[] = [
  { id: 'work', label: 'Work' },
  { id: 'top', label: 'Showreel', to: '/showreel' },
  { id: 'flightplan', label: 'Flight plan' },
  { id: 'contact', label: 'Contact' },
];

/**
 * Вторая страница (/#/work): герой под шоурил, позиционирование,
 * избранные работы, формат в три шага и финальный CTA.
 * Стиль, токены и анимации — как на главной; данные приходят из тех же
 * таблиц Supabase (site_settings, projects), кейсы и метрики не выдумываются.
 */
export default function Work() {
  const { settings, projects } = useSiteData();
  const navigate = useNavigate();
  const [active, setActive] = useState<Project | null>(null);

  useHebrewFont(settings.hebrew_font);

  useEffect(() => {
    document.title = 'always.media · Selected flights';
  }, []);

  // На новой странице всегда прокручиваем наверх
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // «Book your flight» → форма заявки на главной (флаг в sessionStorage)
  const goBooking = () => {
    sessionStorage.setItem('am-scroll', 'booking');
    navigate('/');
  };

  // Модалка плеера: Escape и блокировка скролла — как в Works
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

  const [featured, ...rest] = projects;

  return (
    <>
      <Header settings={settings} links={WORK_LINKS} onCtaClick={goBooking} />
      <main>
        {/* Герой: тёмный фон (#0E1116) под шоурил */}
        <section id="top" className="bg-footage relative overflow-hidden bg-dark text-white">
          <div className="absolute inset-0 bg-gradient-to-t from-dark/85 via-dark/30 to-dark/20" />
          <div className="relative z-10 px-[22px] pb-[100px] pt-[140px]">
            <div className="flex flex-col items-center text-center">
              <BrandLogo
                id={settings.active_logo}
                variants={settings.logo_variants}
                uppercase={settings.logo_case === 'upper'}
                animation={['intro', 'idle']}
                size="var(--fs-hero)"
                className="mb-9"
              />
              <button type="button" className="btn btn-light" onClick={goBooking}>
                {COPY.ctaLabel}
              </button>
            </div>
            <Reveal className="mx-auto mt-[70px] max-w-wrap">
              <VideoPlayer url={settings.showreel_url} poster={settings.showreel_poster_url} title="Showreel" />
            </Reveal>
          </div>
        </section>

        {/* Короткое позиционирование на светлом фоне (#F6F7F9) */}
        <section className="sec alt">
          <div className="mx-auto max-w-wrap text-center">
            <Reveal>
              <h1 className="h2">{COPY.positioning.title}</h1>
            </Reveal>
            <Reveal d={1}>
              <p className="lead mx-auto mt-6 max-w-[680px] text-ink-2">
                FPV video production from {settings.city}.
              </p>
            </Reveal>
          </div>
        </section>

        {/* Selected flights: крупный featured-блок + сетка карточек */}
        <section id="work" className="sec">
          <div className="text-center">
            <Reveal><p className="tag">{COPY.flights.tag}</p></Reveal>
            <Reveal d={1}><h2 className="h2 mt-2">{COPY.flights.title}</h2></Reveal>
          </div>

          {featured && (
            <Reveal className="mx-auto mt-[90px] max-w-wrap">
              <VideoPlayer url={featured.video_url} poster={featured.poster_url} title="Selected flights" />
              <div className="mt-6 max-w-[680px]">
                {featured.category && <p className="tag">{featured.category}</p>}
                <p className="mt-2 text-[clamp(30px,3vw,40px)] font-bold leading-[1.05] tracking-[-.04em]">
                  {featured.title}
                </p>
                {featured.client && <p className="mt-3 text-[17px] text-ink-2">{featured.client}</p>}
                {featured.description && <p className="mt-4 text-[17px] text-ink-2">{featured.description}</p>}
              </div>
            </Reveal>
          )}

          {rest.length > 0 && (
            <div className="mx-auto mt-14 grid max-w-wrap gap-[14px] sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((p, i) => {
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
          )}
        </section>

        {/* Flight plan: формат работы в три шага */}
        <section id="flightplan" className="sec alt">
          <div className="text-center">
            <Reveal><p className="tag">{COPY.process.tag}</p></Reveal>
            <Reveal d={1}><h2 className="h2 mt-2">{COPY.process.title}</h2></Reveal>
          </div>
          <div className="mx-auto mt-[90px] grid max-w-wrap gap-[14px] md:grid-cols-3">
            {COPY.process.steps.map((s, i) => (
              <Reveal key={s.n} d={i}>
                <article className="flex h-full flex-col rounded-panel bg-white p-10 shadow-[0_20px_60px_rgba(14,17,22,.06)]">
                  <p className="tag">{s.n}</p>
                  <h3 className="mt-3 text-[clamp(30px,3vw,40px)] font-bold leading-[1.05] tracking-[-.04em]">{s.name}</h3>
                  <p className="mt-6 text-[15px] text-ink-2">{PLACEHOLDER}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Ready for departure: что нужно для старта */}
        <section className="sec">
          <div className="text-center">
            <Reveal><h2 className="h2">{COPY.departure.title}</h2></Reveal>
          </div>
          <div className="mx-auto mt-[90px] grid max-w-wrap gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {COPY.departure.items.map((item, i) => (
              <Reveal key={item} d={i}>
                <p className="text-[21px] font-semibold tracking-[-.025em]">{item}</p>
                <p className="mt-2 text-[15px] text-ink-2">{PLACEHOLDER}</p>
              </Reveal>
            ))}
          </div>
        </section>
      </main>

      {/* Финальный CTA на тёмном фоне + контакты (цель для Contact) */}
      <div id="contact">
        <Footer settings={settings} onBookClick={goBooking} />
      </div>

      {/* Просмотр ролика из сетки */}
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
    </>
  );
}
