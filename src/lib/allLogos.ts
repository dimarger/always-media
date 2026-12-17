import { LOGOS, type LogoDef } from './logos';
import { SHOWCASE_LOGOS } from './showcaseLogos';

/** Все варианты Logo Switcher: 8 новых (01–08) + 6 отобранных из showcase (11–15, 29). */
export const ALL_LOGOS: readonly LogoDef[] = [...LOGOS, ...SHOWCASE_LOGOS];

export function getLogo(id: string | null | undefined): LogoDef {
  return ALL_LOGOS.find((l) => l.id === id) ?? LOGOS[0];
}

export function isKnownLogoId(v: unknown): v is string {
  return typeof v === 'string' && ALL_LOGOS.some((l) => l.id === v);
}

export type { LogoDef };
