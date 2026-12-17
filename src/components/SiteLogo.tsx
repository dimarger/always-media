import { useEffect, useId, useRef, type CSSProperties } from 'react';
import { getLogo } from '../lib/logos';
import { useLogoPrefs } from '../lib/logoPrefs';

export interface SiteLogoProps {
  /** Переопределить вариант (превью в админке). По умолчанию — выбранный в Logo Switcher. */
  logoId?: string;
  /** full — полный логотип, mark — компактный знак (кольцо в hero, favicon). */
  mode?: 'full' | 'mark';
  /** Переопределить сдвиг акцента (превью в админке). */
  accent?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Новый логотип always.media (AM / ALWAYS.MEDIA, только заглавные).
 * Мгновенно реагирует на выбор в админке (localStorage → useSyncExternalStore).
 */
export default function SiteLogo({ logoId, mode = 'full', accent, className = '', style }: SiteLogoProps) {
  const prefs = useLogoPrefs();
  const logo = getLogo(logoId ?? prefs.id);
  const acc = accent ?? prefs.accent;
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg
      className={`ulp-svg ${className}`.trim()}
      viewBox={mode === 'mark' ? logo.markViewBox : logo.viewBox}
      role="img"
      aria-label={`always.media — ${logo.name}`}
      focusable="false"
      data-logo-variant={logo.id}
      style={{ '--acc': acc, ...style } as CSSProperties}
    >
      {mode === 'mark' ? logo.renderMark(uid) : logo.render(uid)}
    </svg>
  );
}

/**
 * Runtime логотипа: держит скрытый компактный знак и пересобирает favicon
 * (тёмный скруглённый квадрат + выбранный логотип + сдвиг акцента) при каждом
 * изменении выбора. Подключается один раз в App.
 */
export function LogoRuntime() {
  const prefs = useLogoPrefs();
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const src = hostRef.current?.querySelector('svg');
    if (!src) return;
    const logo = getLogo(prefs.id);
    const [vx, vy, vw, vh] = logo.markViewBox.split(/\s+/).map(Number);
    const k = Math.min(46 / vw, 40 / vh);
    const tx = (64 - vw * k) / 2 - vx * k;
    const ty = (64 - vh * k) / 2 - vy * k;

    const clone = src.cloneNode(true) as SVGSVGElement;
    ['class', 'role', 'aria-label', 'data-logo-variant', 'style'].forEach((a) => clone.removeAttribute(a));
    const inner = new XMLSerializer()
      .serializeToString(clone)
      .replace(/^<svg[^>]*>/, '')
      .replace(/<\/svg>\s*$/, '')
      .replace(/currentColor/g, '#FEFEFE');

    const dx = prefs.accent * 0.5;
    const dy = prefs.accent * -0.3;
    const favicon =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      `<style>.ulp-accent{transform:translate(${dx}px,${dy}px)}</style>` +
      '<rect width="64" height="64" rx="14" fill="#14171C"/>' +
      `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${k.toFixed(4)})">${inner}</g>` +
      '</svg>';

    let link = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.type = 'image/svg+xml';
    link.href = `data:image/svg+xml,${encodeURIComponent(favicon)}`;
  }, [prefs.id, prefs.accent]);

  return (
    <div ref={hostRef} className="ulp-fav-src" aria-hidden="true">
      <SiteLogo mode="mark" />
    </div>
  );
}
