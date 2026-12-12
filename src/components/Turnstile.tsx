import { useEffect, useRef } from 'react';

/**
 * Cloudflare Turnstile — опциональный слой Security Shield.
 * Виджет появляется, только если при сборке задан VITE_TURNSTILE_SITE_KEY.
 * Тогда же в секретах Edge Function нужен TURNSTILE_SECRET_KEY — иначе токен никто не проверит.
 * Без ключа компонент ничего не рисует и не грузит скрипт.
 */
export const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? '').trim();

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loader: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loader) {
    loader = new Promise<TurnstileApi>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT_SRC;
      s.async = true;
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile_unavailable')));
      s.onerror = () => {
        loader = null;
        reject(new Error('turnstile_unavailable'));
      };
      document.head.appendChild(s);
    });
  }
  return loader;
}

interface Props {
  onToken: (token: string) => void;
  theme?: 'light' | 'dark';
  /** Смена значения сбрасывает виджет: токен одноразовый. */
  resetSignal?: number;
  className?: string;
}

export default function Turnstile({ onToken, theme = 'light', resetSignal = 0, className = '' }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const cb = useRef(onToken);
  cb.current = onToken;

  useEffect(() => {
    const el = box.current;
    if (!TURNSTILE_SITE_KEY || !el) return;
    let alive = true;
    loadTurnstile()
      .then((ts) => {
        if (!alive) return;
        widget.current = ts.render(el, {
          sitekey: TURNSTILE_SITE_KEY,
          theme,
          callback: (token: string) => cb.current(token),
          'expired-callback': () => cb.current(''),
          'error-callback': () => cb.current(''),
        });
      })
      .catch(() => cb.current(''));
    return () => {
      alive = false;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [theme]);

  useEffect(() => {
    if (!resetSignal || !widget.current || !window.turnstile) return;
    window.turnstile.reset(widget.current);
    cb.current('');
  }, [resetSignal]);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={box} className={className} />;
}
