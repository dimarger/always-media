import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { embedUrl, parseVideo } from '../../lib/media';
import { PLACEHOLDER } from '../../lib/content';
import type { ReelClip } from '../../lib/showcase';

/** Формат времени плеера: 0:05 / 1:24 */
function fmt(t: number): string {
  if (!Number.isFinite(t) || t < 0) return '0:00';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Полноэкранный lightbox-плеер: кастомные контролы (плей/пауза, таймлайн,
 * звук), закрытие по Esc и клику по фону. Для YouTube/Vimeo — iframe
 * (у внешнего плеера свои контролы).
 */
export default function Lightbox({ clip, onClose }: { clip: ReelClip; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const v = parseVideo(clip.video);
  const embed = embedUrl(v, true);

  // Esc + блокировка скролла страницы под модалкой
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  // Автозапуск: вызов из клика — пользовательский жест, звук разрешён
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }, [clip.id]);

  const toggle = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().then(() => setPlaying(true)).catch(() => undefined);
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
  };

  const seekTo = (clientX: number, target: HTMLDivElement) => {
    const el = videoRef.current;
    if (!el || !el.duration) return;
    const r = target.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    el.currentTime = p * el.duration;
    setTime(el.currentTime);
  };

  const onSeekDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    seekTo(e.clientX, e.currentTarget);
  };

  const onSeekMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.buttons === 1) seekTo(e.clientX, e.currentTarget);
  };

  const onSeekKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = videoRef.current;
    if (!el) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const delta = e.key === 'ArrowRight' ? 5 : -5;
      el.currentTime = Math.min(el.duration || 0, Math.max(0, el.currentTime + delta));
      setTime(el.currentTime);
    }
  };

  const pct = duration > 0 ? (time / duration) * 100 : 0;
  const label = isTitle(clip) ? clip.title : clip.category;

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-dark/92 p-4 backdrop-blur"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={onClose}
    >
      <div className="enter relative w-full max-w-[1080px]" onClick={(e) => e.stopPropagation()}>
        {/* Кнопка закрытия */}
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute -top-3 right-0 z-20 grid h-11 w-11 -translate-y-full place-items-center rounded-full bg-white/10 text-white transition-colors duration-300 ease-brand hover:bg-white/25 sm:-top-4 sm:-right-3"
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>

        {/* Плеер */}
        <div className="relative flex max-h-[74vh] items-center justify-center overflow-hidden rounded-card bg-black">
          {v.kind === 'file' && (
            <video
              ref={videoRef}
              src={v.src}
              poster={clip.poster || undefined}
              playsInline
              muted={muted}
              className="max-h-[74vh] max-w-full"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
              onEnded={() => setPlaying(false)}
            />
          )}
          {embed && <iframe className="h-[74vh] w-full" src={embed} title={label} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />}
          {v.kind === 'none' && (
            <div className="grid min-h-[240px] place-items-center px-6 py-16 text-center" data-admin-key={`reels.${clip.id}.video`}>
              <p className="text-[17px] text-white/70">{PLACEHOLDER}</p>
            </div>
          )}

          {/* Кастомные контролы (только для прямых файлов) */}
          {v.kind === 'file' && (
            <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-4 pb-4 pt-12">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label={playing ? 'Pause' : 'Play'}
                  onClick={toggle}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15 text-white transition-colors duration-300 ease-brand hover:bg-white/30"
                >
                  {playing ? (
                    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                      <path d="M6 4h3v12H6zM11 4h3v12h-3z" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 20 20" className="ml-0.5 h-4 w-4" fill="currentColor" aria-hidden="true">
                      <path d="M6 4l10 6-10 6z" />
                    </svg>
                  )}
                </button>

                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Timeline"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration)}
                  aria-valuenow={Math.round(time)}
                  className="group relative h-1.5 flex-1 cursor-pointer rounded-full bg-white/25"
                  onPointerDown={onSeekDown}
                  onPointerMove={onSeekMove}
                  onKeyDown={onSeekKey}
                >
                  <div className="absolute inset-y-0 left-0 rounded-full bg-signal" style={{ width: `${pct}%` }} />
                  <span
                    className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal opacity-0 transition-opacity duration-300 ease-brand group-hover:opacity-100"
                    style={{ left: `${pct}%` }}
                  />
                </div>

                <span className="shrink-0 font-mono-brand text-[12px] tabular-nums text-white/70">
                  {fmt(time)} / {fmt(duration)}
                </span>

                <button
                  type="button"
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  onClick={toggleMute}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15 text-white transition-colors duration-300 ease-brand hover:bg-white/30"
                >
                  {muted ? (
                    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                      <path d="M4 8h3l4-3v10l-4-3H4z" />
                      <path d="M13.5 7.5l4 5M17.5 7.5l-4 5" stroke="currentColor" strokeWidth="1.5" fill="none" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                      <path d="M4 8h3l4-3v10l-4-3H4z" />
                      <path d="M13 7.5a4 4 0 010 5M15.5 5.5a7 7 0 010 9" stroke="currentColor" strokeWidth="1.5" fill="none" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Подпись под плеером */}
        <div className="mt-5 flex items-start justify-between gap-6 text-white">
          <div className="min-w-0">
            <p className="truncate text-[21px] font-semibold tracking-[-.025em]">{label}</p>
            <p className="mt-1 font-mono-brand text-[12px] uppercase tracking-[.1em] text-white/55">
              {clip.tag && clip.tag !== PLACEHOLDER ? clip.tag : clip.category}
              {clip.duration ? ` · ${clip.duration}` : ''}
            </p>
          </div>
          <button type="button" className="btn btn-light btn-sm shrink-0" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/** Название заполнено? (заглушка → показываем категорию) */
function isTitle(clip: ReelClip): boolean {
  return clip.title !== PLACEHOLDER && clip.title.trim() !== '';
}
