import { useEffect, useRef } from 'react';
import AmWordmark from './AmWordmark';
import { LusionButton, SplitText } from '../motion/TextMotion';
import { useTransitionNavigate } from '../motion/PageTransition';
import { COPY } from '../lib/content';
import { filledUrl, parseVideo, scrollToId } from '../lib/media';
import type { SiteSettings } from '../lib/types';

const sameText = (a: string, b: string) => {
  const n = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  return n(a) === n(b);
};

/**
 * Lusion-inspired Hero composition:
 * Light studio frame (#F6F7F9) with masked SplitText headline above a rounded
 * dark cinema stage that opens via clip-path synced to the page curtain,
 * anchored by the 4-crosshair "SCROLL TO EXPLORE" bar below.
 */
export default function Hero({ settings, loading = false }: { settings: SiteSettings; loading?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { siteReady } = useTransitionNavigate();
  const video = parseVideo(settings.hero_video_url);
  const poster = filledUrl(settings.hero_poster_url);
  const src = video.kind === 'file' ? video.src : undefined;

  const title = settings.hero_title?.trim();
  const slogan = !title || sameText(title, settings.hero_cta_label) ? COPY.slogan : title;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = true;
    el.play().catch(() => undefined);
  }, [src]);

  return (
    <section id="top" className="bg-light px-[22px] pb-7 pt-[82px] text-ink">
      <div className="mx-auto flex min-h-[calc(100svh-110px)] max-w-wrap flex-col justify-between gap-6">
        {/* Top editorial statement synced with preloader curtain */}
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
          <h1 className="max-w-[680px] text-[clamp(24px,3vw,38px)] font-medium leading-[1.12] tracking-[-.035em] text-ink">
            <SplitText text={slogan} active={siteReady} delay={80} step={42} />
          </h1>
          <p className="max-w-[340px] text-[15px] leading-relaxed text-ink-2">
            <SplitText text={settings.hero_subtitle} active={siteReady} delay={240} step={30} />
          </p>
        </div>

        {/* Rounded cinema window with clip-path + scale reveal */}
        <div
          className={`l-hero-frame bg-footage relative flex flex-1 min-h-[420px] items-center justify-center overflow-hidden bg-dark text-white sm:min-h-[520px] ${
            siteReady ? 'is-in' : ''
          }`}
        >
          {src && (
            <video
              key={src}
              ref={videoRef}
              className="absolute inset-0 h-full w-full object-cover"
              src={src}
              poster={poster}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-hidden="true"
            />
          )}
          {!src && poster && <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-t from-dark/80 via-dark/25 to-dark/20" aria-hidden="true" />

          <div className="relative z-10 flex flex-col items-center px-6 py-16 text-center">
            <AmWordmark
              id={settings.active_logo}
              variants={settings.logo_variants}
              uppercase={settings.logo_case === 'upper'}
              ready={!loading && siteReady}
              className="mb-8"
            />
            <LusionButton type="button" variant="light" onClick={() => scrollToId('booking')}>
              {settings.hero_cta_label}
            </LusionButton>
          </div>
        </div>

        {/* Bottom 4-crosshair "SCROLL TO EXPLORE" bar (lusion.co signature) */}
        <div className="flex items-center justify-between pt-1 font-mono-brand text-[11px] uppercase tracking-[.16em] text-ink-2">
          <span className="transition-transform duration-500 ease-brand hover:rotate-90">+</span>
          <span className="hidden transition-transform duration-500 ease-brand hover:rotate-90 sm:inline">+</span>
          <button
            type="button"
            onClick={() => scrollToId('work')}
            className="l-roll-host text-ink transition-colors hover:text-signal"
          >
            <span className="l-roll">
              <span className="l-roll-top">Scroll to explore</span>
              <span className="l-roll-bot" aria-hidden="true">Scroll to explore</span>
            </span>
          </button>
          <span className="hidden transition-transform duration-500 ease-brand hover:rotate-90 sm:inline">+</span>
          <span className="transition-transform duration-500 ease-brand hover:rotate-90">+</span>
        </div>
      </div>
    </section>
  );
}
