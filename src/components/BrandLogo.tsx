/**
 * BrandLogo — изолированный компонент словесного знака always.media.
 *
 * Всё взято из брендинг.html:
 *  - строчное латинское написание «always.media» (Decided: lowercase Latin wordmark);
 *  - три версии сигнала: Full stop · i-dot · Propeller;
 *  - четыре шрифта-кандидата: Krona One · Prompt Italic · Titillium Web · Fraunces;
 *  - движение: lift-off / flyby / rec, «One dot moves. Never two.»;
 *  - hero: точка «взлетает» через 1.6 c и затем каждые 5.2 c.
 *
 * Номера '01' | '03' | '06' | '10' в брендбуке НЕ определены, поэтому каждый
 * номер — это настраиваемая пара «версия + шрифт» (props.variants / site_settings.logo_variants).
 * Компонент не зависит от контекста приложения и Supabase.
 */
import { useCallback, useEffect, useMemo, useRef, type CSSProperties } from 'react';

export type LogoId = '01' | '03' | '06' | '10';
export type LogoVersion = 'stop' | 'idot' | 'prop';
export type LogoFontKey = 'krona' | 'prompt' | 'titillium' | 'fraunces';
export type LogoAnimation = 'intro' | 'idle' | 'hover';
export type LogoMotion = 'lift' | 'flyby' | 'rec';

export interface LogoVariant {
  version: LogoVersion;
  font: LogoFontKey;
}
export type LogoVariants = Record<LogoId, LogoVariant>;

export const LOGO_IDS: readonly LogoId[] = ['01', '03', '06', '10'];

export const LOGO_VERSIONS: Record<LogoVersion, string> = {
  stop: 'Full stop',
  idot: 'i-dot',
  prop: 'Propeller',
};

export const LOGO_MOTIONS: Record<LogoMotion, string> = {
  lift: 'Lift-off',
  flyby: 'Flyby',
  rec: 'Rec',
};

interface LogoFontSpec {
  name: string;
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  tracking: string;
  dy: string;
}

/** Параметры шрифтов — 1:1 из объекта FONTS в брендинг.html */
export const LOGO_FONTS: Record<LogoFontKey, LogoFontSpec> = {
  krona: { name: 'Krona One', family: "'Krona One', sans-serif", weight: 400, style: 'normal', tracking: '-.04em', dy: '.0em' },
  prompt: { name: 'Prompt Italic', family: "'Prompt', sans-serif", weight: 700, style: 'italic', tracking: '-.03em', dy: '.06em' },
  titillium: { name: 'Titillium Web', family: "'Titillium Web', sans-serif", weight: 700, style: 'normal', tracking: '-.02em', dy: '.1em' },
  fraunces: { name: 'Fraunces', family: "'Fraunces', serif", weight: 700, style: 'normal', tracking: '-.03em', dy: '.06em' },
};

/**
 * Стартовое соответствие номеров — ДОПУЩЕНИЕ (сетка «шрифт × версия»:
 * 01 Krona/Full stop, 03 Krona/Propeller, 06 Prompt/Propeller, 10 Fraunces/Full stop).
 * Меняется в /admin → Настройки бренда.
 */
export const DEFAULT_LOGO_VARIANTS: LogoVariants = {
  '01': { version: 'stop', font: 'krona' },
  '03': { version: 'prop', font: 'krona' },
  '06': { version: 'prop', font: 'prompt' },
  '10': { version: 'stop', font: 'fraunces' },
};

export function isLogoId(v: unknown): v is LogoId {
  return typeof v === 'string' && (LOGO_IDS as readonly string[]).includes(v);
}

function isVersion(v: unknown): v is LogoVersion {
  return v === 'stop' || v === 'idot' || v === 'prop';
}

function isFont(v: unknown): v is LogoFontKey {
  return typeof v === 'string' && v in LOGO_FONTS;
}

/** Безопасно приводит произвольный JSON (например, из базы) к LogoVariants. */
export function normalizeLogoVariants(raw: unknown): LogoVariants {
  const out: LogoVariants = { ...DEFAULT_LOGO_VARIANTS };
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const id of LOGO_IDS) {
      const v = obj[id];
      if (v && typeof v === 'object') {
        const { version, font } = v as Record<string, unknown>;
        out[id] = {
          version: isVersion(version) ? version : DEFAULT_LOGO_VARIANTS[id].version,
          font: isFont(font) ? font : DEFAULT_LOGO_VARIANTS[id].font,
        };
      }
    }
  }
  return out;
}

function PropellerIcon() {
  return (
    <svg className="prop" viewBox="0 0 20 20" aria-hidden="true">
      <ellipse cx="10" cy="4.6" rx="2.3" ry="4.6" />
      <ellipse cx="10" cy="15.4" rx="2.3" ry="4.6" />
      <circle cx="10" cy="10" r="2.2" />
    </svg>
  );
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export interface BrandLogoProps {
  /** Активный логотип. По умолчанию '01'. */
  id?: LogoId;
  /** Карта номеров → версия/шрифт (обычно из site_settings.logo_variants). */
  variants?: Partial<LogoVariants>;
  /** Прямое переопределение версии/шрифта (для превью в админке). */
  version?: LogoVersion;
  font?: LogoFontKey;
  /** Анимации: intro — один взлёт при появлении; idle — периодический; hover — при наведении. */
  animation?: LogoAnimation | LogoAnimation[] | 'none';
  /** Движение для intro/idle. По умолчанию lift (как в hero брендбука). */
  motion?: LogoMotion;
  /** Движение при наведении. По умолчанию lift. */
  hoverMotion?: LogoMotion;
  introDelay?: number;
  idleInterval?: number;
  /** Кегль: число (px) или CSS-значение (clamp(...)). */
  size?: number | string;
  /** Брендбук: «Current lean: lowercase». CAPITALS — открытый вопрос. */
  uppercase?: boolean;
  /**
   * Резать слово на буквы: каждая — span.wm-l с индексом --i (сигнальная точка /
   * пропеллер тоже считаются буквой). Нужно для побуквенного интро AmWordmark.
   */
  split?: boolean;
  className?: string;
  style?: CSSProperties;
}

export default function BrandLogo({
  id = '01',
  variants,
  version,
  font,
  animation = 'none',
  motion = 'lift',
  hoverMotion = 'lift',
  introDelay = 1600,
  idleInterval = 5200,
  size,
  uppercase = false,
  split = false,
  className = '',
  style,
}: BrandLogoProps) {
  const sigRef = useRef<HTMLElement | null>(null);
  const setSig = useCallback((el: HTMLElement | null) => {
    sigRef.current = el;
  }, []);

  const variant: LogoVariant = useMemo(() => {
    const base = variants?.[id] ?? DEFAULT_LOGO_VARIANTS[id] ?? DEFAULT_LOGO_VARIANTS['01'];
    return { version: version ?? base.version, font: font ?? base.font };
  }, [id, variants, version, font]);

  const animKey = animation === 'none' ? '' : ([] as LogoAnimation[]).concat(animation).join(',');
  const hasIntro = animKey.includes('intro');
  const hasIdle = animKey.includes('idle');
  const hasHover = animKey.includes('hover');

  const play = useCallback((m: LogoMotion) => {
    const el = sigRef.current;
    if (!el || prefersReducedMotion()) return;
    el.classList.remove('m-lift', 'm-flyby', 'm-rec');
    void el.offsetWidth; // перезапуск CSS-анимации
    el.classList.add(`m-${m}`);
  }, []);

  // intro: один взлёт после появления (и при смене версии — как в Logo lab брендбука)
  useEffect(() => {
    if (!hasIntro) return;
    const t = window.setTimeout(() => play(motion), introDelay);
    return () => window.clearTimeout(t);
  }, [hasIntro, introDelay, motion, play, variant.version]);

  // idle: точка взлетает время от времени. Subtle.
  useEffect(() => {
    if (!hasIdle) return;
    const t = window.setInterval(() => play(motion), idleInterval);
    return () => window.clearInterval(t);
  }, [hasIdle, idleInterval, motion, play]);

  const f = LOGO_FONTS[variant.font];
  const css = {
    fontFamily: f.family,
    fontWeight: f.weight,
    fontStyle: f.style,
    letterSpacing: f.tracking,
    textTransform: uppercase ? 'uppercase' : undefined,
    fontSize: typeof size === 'number' ? `${size}px` : size,
    '--dy': f.dy,
    ...style,
  } as CSSProperties;

  // split: буквы нумеруются по порядку в тексте (JSX вычисляется слева направо).
  let n = 0;
  const L = (text: string) =>
    split
      ? Array.from(text).map((ch) => {
          const i = n++;
          return (
            <span key={i} className="wm-l" data-ch={ch} style={{ '--i': i } as CSSProperties}>
              {ch}
            </span>
          );
        })
      : text;
  const asLetter = (cls: string) =>
    split ? { className: `${cls} wm-l`, style: { '--i': n++ } as CSSProperties } : { className: cls };

  return (
    <span
      role="img"
      aria-label="always.media"
      className={`wm ${hasIntro ? 'enter' : ''} ${className}`.trim()}
      style={css}
      onMouseEnter={hasHover ? () => play(hoverMotion) : undefined}
      data-logo-id={id}
    >
      {variant.version === 'stop' && (
        <>
          {L('always')}
          <span ref={setSig} className="stop">
            {L('.')}
          </span>
          {L('media')}
        </>
      )}
      {variant.version === 'idot' && (
        <>
          {L('alwaysmed')}
          <span className="i">
            {L('ı')}
            <b ref={setSig} {...asLetter('dot')} />
          </span>
          {L('a')}
        </>
      )}
      {variant.version === 'prop' && (
        <>
          {L('always')}
          <span ref={setSig} {...asLetter('pw')}>
            <PropellerIcon />
          </span>
          {L('media')}
        </>
      )}
    </span>
  );
}
