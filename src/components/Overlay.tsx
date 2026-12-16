import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { lockScroll, unlockScroll } from '../motion/smoothScroll';

/** Глобальное событие «закрыть все оверлеи» — его шлёт логотип в шапке. */
export const CLOSE_OVERLAYS = 'am:close-overlays';

export function closeOverlays(): void {
  window.dispatchEvent(new Event(CLOSE_OVERLAYS));
}

/** Остановить медиа внутри узла: <video>/<audio> — pause(), YouTube/Vimeo — команда паузы. */
function stopMedia(root: HTMLElement | null): void {
  if (!root) return;
  root.querySelectorAll<HTMLMediaElement>('video, audio').forEach((m) => m.pause());
  root.querySelectorAll('iframe').forEach((f) => {
    const w = f.contentWindow;
    if (!w) return;
    w.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: '' }), '*');
    w.postMessage(JSON.stringify({ method: 'pause' }), '*');
  });
}

interface Props {
  label: string;
  onClose: () => void;
  children: ReactNode;
  /** Ширина контента. По умолчанию — до 1080px, но не выше экрана (16:9 целиком в кадре). */
  className?: string;
}

/**
 * Полноэкранный оверлей плеера / lightbox. Начинается под шапкой (52px),
 * поэтому навигация (логотип, ← Back) всегда доступна. Закрытие: кнопка ×
 * в правом верхнем углу, Esc, клик по фону, клик по логотипу
 * (событие CLOSE_OVERLAYS). При закрытии и размонтировании видео на паузе.
 */
export default function Overlay({
  label,
  onClose,
  children,
  className = 'max-w-[min(1080px,max(320px,calc((100vh_-_300px)*16/9)))]',
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const close = useCallback(() => {
    stopMedia(rootRef.current);
    onCloseRef.current();
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener(CLOSE_OVERLAYS, close);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    lockScroll('overlay');
    closeBtnRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(CLOSE_OVERLAYS, close);
      document.body.style.overflow = prevOverflow;
      unlockScroll('overlay');
      stopMedia(root);
    };
  }, [close]);

  return (
    <div ref={rootRef} className="fixed inset-x-0 bottom-0 top-[52px] z-[70]" role="dialog" aria-modal="true" aria-label={label}>
      <div className="absolute inset-0 bg-dark/[.92] backdrop-blur" aria-hidden="true" />

      {/* Прокручиваемая область: клик по фону закрывает */}
      <div className="relative h-full overflow-y-auto overscroll-contain" onClick={close}>
        <div className="flex min-h-full items-center justify-center px-4 pb-8 pt-16 sm:px-8">
          <div className={`enter w-full ${className}`} onClick={(e) => e.stopPropagation()}>
            {children}
          </div>
        </div>
      </div>

      {/* Закрыть — всегда в правом верхнем углу */}
      <button
        ref={closeBtnRef}
        type="button"
        aria-label="Close"
        title="Close (Esc)"
        onClick={close}
        className="absolute right-4 top-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white transition-colors duration-300 ease-brand hover:bg-signal focus-visible:bg-signal sm:right-6 sm:top-4"
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M5 5l10 10M15 5L5 15" />
        </svg>
      </button>
    </div>
  );
}
