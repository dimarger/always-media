import { useEffect, useId, useRef, type CSSProperties } from 'react';
import { getLogo } from '../lib/allLogos';
import { useLogoPrefs, type ShowcaseCase } from '../lib/logoPrefs';

export interface SiteLogoProps {
  /** Переопределить вариант (превью в админке). По умолчанию — выбранный в Logo Switcher. */
  logoId?: string;
  /** full — полный логотип, mark — компактный знак, auto — mark для showcase-композиций, иначе full. */
  mode?: 'full' | 'mark' | 'auto';
  /** Для showcase-вариантов: upper (заглавные AM) или lower (оригинал из showcase). */
  caseMode?: ShowcaseCase;
  /** Переопределить сдвиг акцента (превью в админке). */
  accent?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Логотип always.media: новая ревизия (AM / ALWAYS.MEDIA, 01–08) и 6 вариантов
 * из top20_logo_showcase.html (11–15, 29) с переключением UPPERCASE / lowercase.
 * Мгновенно реагирует на выбор в админке (localStorage → useSyncExternalStore).
 */
export default function SiteLogo({ logoId, mode = 'full', caseMode, accent, className = '', style }: SiteLogoProps) {
  const prefs = useLogoPrefs();
  const logo = getLogo(logoId ?? prefs.id);
  const acc = accent ?? prefs.accent;
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const resolvedMode = mode === 'auto' ? (logo.group === 'showcase' ? 'mark' : 'full') : mode;
  const isShowcase = logo.group === 'showcase' && !!logo.renderOriginal;
  const lower = isShowcase && (caseMode ?? prefs.showcaseCase) === 'lower';
  const content =
    resolvedMode === 'mark'
      ? (lower ? logo.renderMarkOriginal! : logo.renderMark)(uid)
      : (lower ? logo.renderOriginal! : logo.render)(uid);
  return (
    <svg
      className={`ulp-svg ${className}`.trim()}
      viewBox={resolvedMode === 'mark' ? logo.markViewBox : logo.viewBox}
      role="img"
      aria-label={`always.media — ${isShowcase ? `Showcase #${logo.showcaseNum}, ` : ''}${logo.name}${isShowcase ? ` (${lower ? 'lowercase original' : 'UPPERCASE'})` : ''}`}
      focusable="false"
      data-logo-variant={logo.id}
      data-logo-group={logo.group ?? 'caps'}
      data-logo-mode={resolvedMode}
      data-logo-case={isShowcase ? (lower ? 'lower' : 'upper') : undefined}
      style={{ '--acc': acc, ...style } as CSSProperties}
    >
      {content}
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
    ['class', 'role', 'aria-label', 'data-logo-variant', 'data-logo-group', 'data-logo-mode', 'data-logo-case', 'style'].forEach((a) => clone.removeAttribute(a));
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
  }, [prefs.id, prefs.accent, prefs.showcaseCase]);

  return (
    <div ref={hostRef} className="ulp-fav-src" aria-hidden="true">
      <SiteLogo mode="mark" />
    </div>
  );
}
