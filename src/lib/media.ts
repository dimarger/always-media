import { scrollToTarget } from '../motion/smoothScroll';
import { PLACEHOLDER } from './content';

/** true, если значение пустое или это заглушка «[Заполнить в /admin]». */
export function isPlaceholder(value: string | null | undefined): boolean {
  if (!value) return true;
  const v = value.trim();
  return v === '' || v.includes('[Заполнить') || v === PLACEHOLDER;
}

/** URL или undefined, если поле не заполнено. */
export function filledUrl(value: string | null | undefined): string | undefined {
  return isPlaceholder(value) ? undefined : (value as string).trim();
}

export type VideoKind =
  | { kind: 'youtube'; id: string }
  | { kind: 'vimeo'; id: string }
  | { kind: 'file'; src: string }
  | { kind: 'none' };

export function parseVideo(url: string | null | undefined): VideoKind {
  const src = filledUrl(url);
  if (!src) return { kind: 'none' };
  const yt = src.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  if (yt) return { kind: 'youtube', id: yt[1] };
  const vm = src.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vm) return { kind: 'vimeo', id: vm[1] };
  return { kind: 'file', src };
}

export function embedUrl(v: VideoKind, autoplay = false): string | undefined {
  if (v.kind === 'youtube') return `https://www.youtube-nocookie.com/embed/${v.id}?rel=0&playsinline=1${autoplay ? '&autoplay=1' : ''}`;
  if (v.kind === 'vimeo') return `https://player.vimeo.com/video/${v.id}?dnt=1${autoplay ? '&autoplay=1' : ''}`;
  return undefined;
}

export function youtubeThumb(v: VideoKind): string | undefined {
  return v.kind === 'youtube' ? `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg` : undefined;
}

/** Номер рейса и штрихкод посадочного талона — алгоритм из брендинг.html */
export function hashString(s: string): number {
  return [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
}

export function flightNumber(seed: string): string {
  return 'AM ' + String((hashString(seed) % 900) + 100);
}

export function barcodeWidths(seed: string, count = 26): number[] {
  let x = hashString(seed);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    x = (x * 1103515245 + 12345) >>> 0;
    out.push(1 + ((x >>> 16) % 4));
  }
  return out;
}

export function iataCode(city: string): string {
  return city.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'HFA';
}

export function whatsappLink(value: string): string | undefined {
  if (isPlaceholder(value)) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  const digits = value.replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : undefined;
}

export function instagramLink(value: string): string | undefined {
  if (isPlaceholder(value)) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  const handle = value.replace(/^@/, '').trim();
  return handle ? `https://instagram.com/${handle}` : undefined;
}

export function scrollToId(id: string): void {
  if (id === 'top') {
    scrollToTarget(0, { offset: 0, duration: 1.3 });
    return;
  }
  const el = document.getElementById(id);
  if (!el) return;
  // Pinned scenes must land exactly on their top edge so the pin engages cleanly.
  const offset = el.dataset.scrollAlign === 'top' ? 0 : -64;
  scrollToTarget(el, { offset, duration: 1.6 });
}
