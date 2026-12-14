import { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import BrandLogo from '../components/BrandLogo';
import { LineReveal, MediaReveal } from '../motion/ScrollChoreography';
import { LusionButton, RollText, ScrambleText, SplitText } from '../motion/TextMotion';
import { useTransitionNavigate } from '../motion/PageTransition';
import VideoPlayer from '../components/VideoPlayer';
import Overlay from '../components/Overlay';
import { COPY, PLACEHOLDER } from '../lib/content';
import { filledUrl, parseVideo, youtubeThumb } from '../lib/media';
import { useHebrewFont, useSiteData } from '../hooks/useSiteData';
import type { Project } from '../lib/types';

export default function Work() {
  const { settings, projects } = useSiteData();
  const { goTo } = useTransitionNavigate();
  const [active, setActive] = useState<Project | null>(null);

  useHebrewFont(settings.hebrew_font);

  useEffect(() => {
    document.title = 'always.media · Selected flights';
    window.scrollTo(0, 0);
  }, []);

  const goBooking = () => {
    sessionStorage.setItem('am-scroll', 'booking');
    goTo('/');
  };

  const [featured, ...rest] = projects;

  return (
    <>
      <Header settings={settings} onCtaClick={goBooking} back />
      <main>
        <section id="top" className="bg-light px-[22px] pb-16 pt-[104px]">
          <div className="mx-auto max-w-wrap">
            <div className="bg-footage overflow-hidden rounded-[22px] bg-dark px-6 pb-12 pt-16 text-white sm:px-10">
              <div className="flex flex-col items-center text-center">
                <BrandLogo
                  id={settings.active_logo}
                  variants={settings.logo_variants}
                  version="stop"
                  uppercase={settings.logo_case === 'upper'}
                  animation={['intro', 'idle']}
                  size="clamp(36px, 7.5vw, 110px)"
                  className="mb-8"
                />
                <LusionButton type="button" variant="light" onClick={goBooking}>
                  {COPY.ctaLabel}
                </LusionButton>
              </div>
              <MediaReveal className="mt-12">
                <VideoPlayer url={settings.showreel_url} poster={settings.showreel_poster_url} title="Showreel" />
              </MediaReveal>
            </div>
          </div>
        </section>

        <section className="sec bg-white">
          <div className="mx-auto max-w-wrap text-center">
            <h1 className="h2">
              <SplitText text={COPY.positioning.title} mode="words" />
            </h1>
            <p className="lead mx-auto mt-6 max-w-[680px] text-ink-2">
              FPV video production from {settings.city}.
            </p>
          </div>
        </section>

        <section id="work" className="sec bg-light">
          <div className="mx-auto max-w-wrap">
            <p className="tag"><ScrambleText text={COPY.flights.tag} /></p>
            <h2 className="h2 mt-3"><SplitText text={COPY.flights.title} mode="chars" step={24} /></h2>

            {featured && (
              <div className="mt-14">
                <MediaReveal>
                  <VideoPlayer url={featured.video_url} poster={featured.poster_url} title="Selected flights" />
                </MediaReveal>
                <div className="mt-6 max-w-[680px]">
                  {featured.category && <p className="tag"><ScrambleText text={featured.category} /></p>}
                  <p className="mt-2 text-[clamp(28px,3vw,40px)] font-medium leading-[1.06] tracking-[-.04em]">
                    {featured.title}
                  </p>
                  {featured.client && <p className="mt-2 text-[16px] text-ink-2">{featured.client}</p>}
                  {featured.description && <p className="mt-4 text-[16px] text-ink-2">{featured.description}</p>}
                </div>
              </div>
            )}

            {rest.length > 0 && (
              <div className="mt-16 grid gap-x-7 gap-y-14 sm:grid-cols-2">
                {rest.map((p, i) => {
                  const v = parseVideo(p.video_url);
                  const thumb = filledUrl(p.poster_url) ?? youtubeThumb(v);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActive(p)}
                      className="l-roll-host group block w-full text-left"
                      aria-label={`Play: ${p.title}`}
                    >
                      <MediaReveal delay={(i % 2) * 100}>
                        <div className="bg-footage relative aspect-[16/10] overflow-hidden rounded-[20px]">
                          {thumb ? (
                            <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 ease-brand group-hover:scale-[1.05]" />
                          ) : v.kind === 'file' ? (
                            <video src={v.src} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                          ) : null}
                          <span className="absolute bottom-4 left-4 grid h-11 w-11 place-items-center rounded-full bg-white text-graphite transition-all duration-500 ease-brand group-hover:scale-110 group-hover:bg-signal group-hover:text-white">
                            <svg viewBox="0 0 20 20" className="ml-0.5 h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M6 4l10 6-10 6z" /></svg>
                          </span>
                        </div>
                      </MediaReveal>
                      <div className="mt-4 px-1">
                        {p.category && <p className="font-mono-brand text-[11px] uppercase tracking-[.12em] text-ink-3"><ScrambleText text={p.category} /></p>}
                        <p className="mt-1 text-[24px] font-medium tracking-[-.03em]"><RollText text={p.title} perChar /></p>
                        {p.client && <p className="text-[14px] text-ink-2">{p.client}</p>}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section id="flightplan" className="sec bg-white">
          <div className="mx-auto max-w-wrap">
            <p className="tag"><ScrambleText text={COPY.process.tag} /></p>
            <h2 className="h2 mt-3"><SplitText text={COPY.process.title} mode="chars" step={24} /></h2>
            <LineReveal className="mt-12" />
            <div className="grid md:grid-cols-3">
              {COPY.process.steps.map((s) => (
                <article key={s.n} className="border-b border-line py-10 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0">
                  <p className="tag"><ScrambleText text={s.n} /></p>
                  <h3 className="mt-3 text-[clamp(28px,3vw,38px)] font-medium leading-[1.06] tracking-[-.04em]">{s.name}</h3>
                  <p className="mt-5 text-[15px] text-ink-2">{PLACEHOLDER}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <div id="contact">
        <Footer settings={settings} onBookClick={goBooking} />
      </div>

      {active && (
        <Overlay label={active.title} onClose={() => setActive(null)}>
          <VideoPlayer url={active.video_url} poster={active.poster_url} title={active.title} autoPlay />
          <div className="mt-5 flex items-start justify-between gap-6 text-white">
            <div>
              <p className="text-[21px] font-semibold">{active.title}</p>
              {active.client && <p className="text-white/60">{active.client}</p>}
              {active.description && <p className="mt-3 max-w-[680px] text-white/75">{active.description}</p>}
            </div>
            <button type="button" className="btn btn-light btn-sm shrink-0" onClick={() => setActive(null)}>
              Close
            </button>
          </div>
        </Overlay>
      )}
    </>
  );
}
