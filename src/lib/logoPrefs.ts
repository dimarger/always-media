import { useSyncExternalStore } from 'react';
import { isKnownLogoId } from './allLogos';

/**
 * Настройки логотипов (Logo Switcher в админке).
 * Хранятся в localStorage и применяются мгновенно на всём сайте:
 *   id           — вариант: 01…08 (новая ревизия) или 11, 12, 13, 14, 15, 29 (showcase);
 *   scale        — размер логотипа в шапке, 75…140 %;
 *   accent       — сдвиг акцентной точки/вектора, -12…+12;
 *   showcaseCase — для вариантов из showcase: 'upper' (заглавные AM, по умолчанию)
 *                  или 'lower' (оригинал из top20_logo_showcase.html со строчной «am»).
 */
export type ShowcaseCase = 'upper' | 'lower';

export interface LogoPrefs {
  id: string;
  scale: number;
  accent: number;
  showcaseCase: ShowcaseCase;
}

export const LOGO_PREFS_KEY = 'am-logo-prefs-v1';
export const SCALE_MIN = 75;
export const SCALE_MAX = 140;
export const ACCENT_MIN = -12;
export const ACCENT_MAX = 12;
export const DEFAULT_LOGO_PREFS: LogoPrefs = { id: '01', scale: 100, accent: 0, showcaseCase: 'upper' };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function normalizeLogoPrefs(raw: unknown): LogoPrefs {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<LogoPrefs>;
  const scale = Number(o.scale);
  const accent = Number(o.accent);
  return {
    id: isKnownLogoId(o.id) ? o.id : DEFAULT_LOGO_PREFS.id,
    scale: Number.isFinite(scale) ? clamp(Math.round(scale), SCALE_MIN, SCALE_MAX) : DEFAULT_LOGO_PREFS.scale,
    accent: Number.isFinite(accent) ? clamp(Math.round(accent), ACCENT_MIN, ACCENT_MAX) : DEFAULT_LOGO_PREFS.accent,
    showcaseCase: o.showcaseCase === 'lower' ? 'lower' : 'upper',
  };
}

function read(): LogoPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_LOGO_PREFS };
  try {
    return normalizeLogoPrefs(JSON.parse(window.localStorage.getItem(LOGO_PREFS_KEY) ?? 'null'));
  } catch {
    return { ...DEFAULT_LOGO_PREFS };
  }
}

let state: LogoPrefs = read();
const listeners = new Set<() => void>();
let storageBound = false;

function emit(): void {
  listeners.forEach((fn) => fn());
}

function bindStorage(): void {
  if (storageBound || typeof window === 'undefined') return;
  storageBound = true;
  window.addEventListener('storage', (e) => {
    if (e.key !== LOGO_PREFS_KEY && e.key !== null) return;
    state = read();
    emit();
  });
}

export function getLogoPrefs(): LogoPrefs {
  return state;
}

export function setLogoPrefs(patch: Partial<LogoPrefs>): void {
  const next = normalizeLogoPrefs({ ...state, ...patch });
  if (next.id === state.id && next.scale === state.scale && next.accent === state.accent && next.showcaseCase === state.showcaseCase) return;
  state = next;
  try {
    window.localStorage.setItem(LOGO_PREFS_KEY, JSON.stringify(state));
  } catch {
    /* приватный режим / переполнение — просто держим значение в памяти */
  }
  emit();
}

export function resetLogoPrefs(): void {
  state = { ...DEFAULT_LOGO_PREFS };
  try {
    window.localStorage.removeItem(LOGO_PREFS_KEY);
  } catch {
    /* ignore */
  }
  emit();
}

export function subscribeLogoPrefs(cb: () => void): () => void {
  bindStorage();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useLogoPrefs(): LogoPrefs {
  return useSyncExternalStore(subscribeLogoPrefs, getLogoPrefs, () => DEFAULT_LOGO_PREFS);
}
