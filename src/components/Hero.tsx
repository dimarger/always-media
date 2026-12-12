import { useEffect, useRef } from 'react';
import AmWordmark from './AmWordmark';
import { COPY } from '../lib/content';
import { filledUrl, parseVideo, scrollToId } from '../lib/media';
import type { SiteSettings } from '../lib/types';

/**
 * Первый экран. Брендбук: «light base / dark only behind footage» —
 * поэтому тёмный фон здесь только под видео. Пока видео не загружено,
 * вместо него — градиент --footage из брендбука.
 * Фоновое видео — прямой файл (mp4/webm), YouTube/Vimeo фоном не проигрываются.
 */
/** Сравнение без учёта регистра, пробелов и пунктуации: «Book your flight.» === «book your flight». */
const sameText = (a: string, b: string) => {
  const n = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  return n(a) === n(b);
};

export default function Hero({ settings, loading = false }: { settings: SiteSettings; loading?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const video = parseVideo(settings.hero_video_url);
  const poster = filledUrl(settings.hero_poster_url);
  const src = video.kind === 'file' ? video.src : undefined;

  // Слоган над кнопкой — из /admin (hero_title). Если он пустой или повторяет текст
  // кнопки (старое «Book your flight.» в базе) — фирменный «Modest words. Spectacular footage.»
  const title = settings.hero_title?.trim();
  const slogan = !title || sameText(title, settings.hero_cta_label) ? COPY.slogan : title;

  // React не всегда выставляет атрибут muted в DOM — без него autoplay блокируется
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = true;
    el.play().catch(() => undefined);
  }, [src]);

  return (
    <section id="top" className="bg-footage relative flex min-h-[100svh] items-center justify-center overflow-hidden bg-dark text-white">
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
      <div className="absolute inset-0 bg-gradient-to-t from-dark/85 via-dark/30 to-dark/20" />

      <div className="relative z-10 flex flex-col items-center px-[22px] pb-[100px] pt-[140px] text-center">
        <AmWordmark
          id={settings.active_logo}
          variants={settings.logo_variants}
          uppercase={settings.logo_case === 'upper'}
          ready={!loading}
          className="mb-9"
        />
        <h1 className="text-[length:var(--fs-lead)] font-semibold tracking-[-.025em]">{slogan}</h1>
        <p className="lead mx-auto mt-4 max-w-[680px] text-white/75">{settings.hero_subtitle}</p>
        <button type="button" className="btn btn-light mt-10" onClick={() => scrollToId('booking')}>
          {settings.hero_cta_label}
        </button>
      </div>
    </section>
  );
}
