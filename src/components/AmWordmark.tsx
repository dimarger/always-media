import { useCallback, useEffect, useRef, useState } from 'react';
import AmMark from './AmMark';
import BrandLogo, { type LogoId, type LogoVariants } from './BrandLogo';

export interface AmWordmarkProps {
  /** Активный логотип (номер сетки «шрифт × версия»). */
  id?: LogoId;
  /** Карта номеров → версия/шрифт (site_settings.logo_variants). */
  variants?: Partial<LogoVariants>;
  /** Брендбук: «Current lean: lowercase». */
  uppercase?: boolean;
  /** Кегль фразы. По умолчанию — --fs-hero, но не шире вьюпорта. */
  size?: number | string;
  /**
   * Данные логотипа уже окончательные (Supabase ответил). Пока false — интро ждёт,
   * чтобы не сыграть для дефолтного варианта и не перепрыгнуть на другой (страховка — 2.5 c).
   */
  ready?: boolean;
  className?: string;
}

/**
 * AmWordmark — логотип собирается из монограммы «am» в ОДНОЙ и той же позиции
 * (на месте заголовка, без выноса значка наверх). Одна красная точка — «One dot moves. Never two.»
 *
 *   0.0–0.5 c  Фаза 1. По центру фразы — только знак «am» (AmMark) с точкой #F43B39.
 *              Глиф знака = высоте строчных букв заголовка, низ глифа — на линии букв.
 *   0.5–1.4 c  Фаза 2. Знак растворяется в пару букв «а»+«m» самого вордмарка в этой же
 *              строке; «a» уходит в начало always, «m» — в начало media, остальные буквы
 *              проявляются с лёгким трекингом. Одновременно точка знака срывается
 *              и дугой (FPV) облетает всю фразу → садится на сигнальную точку вордмарка.
 *   1.4 c →    Фаза 3. Короткий блик в точке посадки + световая волна по контуру букв,
 *              дальше — чистый статичный «always.media».
 *
 * Тайминги — CSS-переменные .aw (index.css), координаты — здесь в measure() (в px,
 * относительно корня): считаются по реальной раскладке, поэтому верны для 320 / 375 /
 * 1440 px и любого шрифта/версии логотипа (точка / i-dot / пропеллер).
 *
 * Фазы: wait (ждём шрифты и данные) → on (играем) → done. Интро играет один раз
 * за жизнь компонента: ре-рендеры (ответ Supabase) его не перезапускают. Клик/тап/клавиша —
 * пропуск; изменение раскладки во время интро (поворот, resize) — тоже пропуск, чтобы
 * точка не приземлилась мимо. Буквы режет сам BrandLogo (prop split) — DOM, которым
 * владеет React, мы не трогаем: координаты отдаются CSS-переменными на корне.
 */

type Phase = 'wait' | 'on' | 'done';

/** Последняя анимация (световая волна по буквам) заканчивается ~2.25 c — с запасом. */
const INTRO_MS = 2400;
/** Не дольше этого ждём шрифты и Supabase. */
const READY_TIMEOUT_MS = 2500;
/** При пропуске знак «am» догасает (CSS .aw.is-done .aw-mark) и размонтируется. */
const MARK_OUT_MS = 450;

/**
 * Геометрия AmMark в долях ширины бокса (viewBox 1024, после FIT = 1.55 относительно 512):
 * глиф «am» x 225.8…766.2, y 416.1…647.3 → x 68.5…905.9, y 363.4…721.7;
 * точка (784.8, 405), r 30.33 → (934.84, 346.15), r 47.01.
 */
const MARK_GLYPH = { h: 358.33 / 1024, cx: 487.19 / 1024, bottom: 721.73 / 1024 };
const MARK_DOT = { x: 934.84 / 1024, y: 346.15 / 1024, d: 94.02 / 1024 };

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Видимый глиф (ink) символа внутри inline-block элемента, в координатах окна.
 * Бокс элемента — это вся строка, поэтому базовую линию и границы буквы берём из метрик
 * canvas. Без fontBoundingBox* (старые браузеры) — запасной вариант по боксу.
 */
function glyphInk(el: HTMLElement, ch: string): { top: number; bottom: number; cx: number; w: number } {
  const box = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const fs = parseFloat(cs.fontSize) || box.height;
  const small = ch === '.';
  const fallback = small
    ? { top: box.top + box.height * 0.66, bottom: box.top + box.height * 0.8, cx: box.left + box.width / 2, w: fs * 0.16 }
    : { top: box.top + box.height * 0.34, bottom: box.top + box.height * 0.8, cx: box.left + box.width / 2, w: box.width };
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return fallback;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = ctx.measureText(cs.textTransform === 'uppercase' ? ch.toUpperCase() : ch);
  const fA = m.fontBoundingBoxAscent;
  const fD = m.fontBoundingBoxDescent;
  if (!fA || fD === undefined) return fallback;
  // line-height: 1 → полуинтерлиньяж делит разницу между высотой бокса и высотой шрифта.
  const baseline = box.top + (box.height - (fA + fD)) / 2 + fA;
  return {
    top: baseline - m.actualBoundingBoxAscent,
    bottom: baseline + m.actualBoundingBoxDescent,
    cx: box.left + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
    w: m.actualBoundingBoxRight + m.actualBoundingBoxLeft,
  };
}

export default function AmWordmark({
  id = '01',
  variants,
  uppercase,
  size = 'min(var(--fs-hero), calc((100vw - 64px) / 9))',
  ready = true,
  className = '',
}: AmWordmarkProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>(() => (prefersReducedMotion() ? 'done' : 'wait'));
  /** Знак «am» в DOM: только на время интро (при reduced motion — не рендерится вовсе). */
  const [markMounted, setMarkMounted] = useState(() => !prefersReducedMotion());
  const [fontsReady, setFontsReady] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  /**
   * Замер всей хореографии. Вызывается в фазе wait, до .is-on: на буквах ещё нет
   * transform, вордмарк стоит в финальной раскладке (просто невидим).
   */
  const measure = useCallback((): boolean => {
    const root = rootRef.current;
    if (!root) return false;

    const wm = root.querySelector<HTMLElement>('.wm');
    const letters = Array.from(root.querySelectorAll<HTMLElement>('.wm .wm-l'));
    const a = letters[0];
    const m = letters.find((el) => el.dataset.ch === 'm');
    const sig = root.querySelector<HTMLElement>('.wm .stop, .wm .dot, .wm .pw');
    if (!wm || !a || !m || !sig) return false;

    const r = root.getBoundingClientRect();
    const w = wm.getBoundingClientRect();
    if (!w.width || !w.height) return false;
    const fs = parseFloat(getComputedStyle(wm).fontSize) || w.height;
    const cx = w.left + w.width / 2;

    // 1. Монограмма: глиф «am» ровно высотой строчной «a» заголовка, низ — на линии
    //    букв, центр глифа — по центру будущей фразы.
    const ink = glyphInk(a, 'a');
    const xh = Math.max(6, ink.bottom - ink.top);
    const mkW = xh / MARK_GLYPH.h;
    const mkX = cx - mkW * MARK_GLYPH.cx;
    const mkY = ink.bottom - mkW * MARK_GLYPH.bottom;

    // 2. «a» и «m» стартуют парой «am» в центре (на месте знака) и расходятся на свои места.
    const ab = a.getBoundingClientRect();
    const mb = m.getBoundingClientRect();
    const pairLeft = cx - (ab.width + mb.width) / 2;
    const ax = pairLeft - ab.left;
    const mx = pairLeft + ab.width - mb.left;

    // 3. Дрон: старт — точка знака, финиш — сигнальная точка вордмарка.
    const d0x = mkX + mkW * MARK_DOT.x;
    const d0y = mkY + mkW * MARK_DOT.y;
    const dd = Math.max(6, mkW * MARK_DOT.d);

    let sx: number;
    let sy: number;
    let sd: number;
    if (sig.classList.contains('stop')) {
      const p = glyphInk(sig.querySelector<HTMLElement>('.wm-l') ?? sig, '.');
      sx = p.cx;
      sy = (p.top + p.bottom) / 2;
      sd = Math.max(p.w, p.bottom - p.top);
    } else {
      // i-dot — сам кружок; пропеллер — его SVG (бокс .pw выше иконки на всю строку).
      const target = sig.querySelector('svg') ?? sig;
      const b = target.getBoundingClientRect();
      sx = b.left + b.width / 2;
      sy = b.top + b.height / 2;
      sd = sig.classList.contains('pw') ? b.width * 0.45 : b.width;
    }
    sd = Math.max(4, sd);

    // Траектория облёта (ключи — index.css, am-fly-x / am-fly-y): взлёт вправо →
    // разворот за «media» (d2x) → на апексе (d1y) над всей фразой влево → разворот
    // перед «always» (d1x) → обратно над буквами (d2y) → пикирование на сигнальную точку (d3).
    // Оси X и Y анимируются раздельно со сдвинутыми ключами — плавная дуга без углов.
    const apexY = w.top - Math.max(16, fs * 0.42);
    const flyY = w.top - Math.max(8, fs * 0.18);
    // На узком экране (320–375 px) развороты не уходят за край видимой области.
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const edge = Math.max(6, dd);
    const clampX = (x: number) => Math.min(vw - edge, Math.max(edge, x));
    const turnL = clampX(w.left - fs * 0.1);
    const turnR = clampX(w.right + fs * 0.1);

    const px = (k: string, v: number) => root.style.setProperty(k, `${v.toFixed(1)}px`);
    px('--mk-x', mkX - r.left);
    px('--mk-y', mkY - r.top);
    px('--mk-w', mkW);
    px('--ax', ax);
    px('--mx', mx);
    px('--dd', dd);
    px('--dd1', sd);
    px('--d0x', d0x - r.left);
    px('--d0y', d0y - r.top);
    px('--d1x', turnL - r.left);
    px('--d1y', apexY - r.top);
    px('--d2x', turnR - r.left);
    px('--d2y', flyY - r.top);
    px('--d3x', sx - r.left);
    px('--d3y', sy - r.top);
    root.style.setProperty('--ds', (sd / dd).toFixed(3));
    root.style.setProperty('--mid', ((letters.length - 1) / 2).toFixed(1));
    return true;
  }, []);

  // 1. Шрифты (ширина фразы и метрики букв от них зависят) + страховочный таймер.
  //    Только при монтировании: в wait фаза уже не вернётся.
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(() => alive && setTimedOut(true), READY_TIMEOUT_MS);
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (fonts?.ready?.then) {
      const ok = () => alive && setFontsReady(true);
      fonts.ready.then(ok, ok);
    } else {
      setFontsReady(true);
    }
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, []);

  // 2. Старт: шрифты и данные готовы (или вышло время) → замер → играем.
  //    Играет один раз: из on/done в wait фаза не возвращается.
  useEffect(() => {
    if (phase !== 'wait') return;
    if (!timedOut && !(fontsReady && ready)) return;
    setPhase(measure() ? 'on' : 'done');
  }, [phase, fontsReady, ready, timedOut, measure]);

  // 3. Финал, пропуск по клику/тапу/клавише и пропуск при смене раскладки.
  useEffect(() => {
    if (phase === 'done') return;

    const skip = () => setPhase('done');
    const pos = () => {
      const b = rootRef.current?.getBoundingClientRect();
      return b ? { x: b.left, y: b.top + window.scrollY, w: b.width } : null;
    };
    const p0 = pos();
    const onResize = () => {
      const p = pos();
      if (!p0 || !p || Math.abs(p.x - p0.x) > 1 || Math.abs(p.y - p0.y) > 1 || Math.abs(p.w - p0.w) > 1) skip();
    };

    window.addEventListener('pointerdown', skip, { passive: true });
    window.addEventListener('keydown', skip);
    window.addEventListener('resize', onResize);

    let t = 0;
    if (phase === 'on') {
      t = window.setTimeout(() => setPhase('done'), INTRO_MS);
    }

    return () => {
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('resize', onResize);
      window.clearTimeout(t);
    };
  }, [phase]);

  // 4. После финала (или пропуска) знак «am» уходит из DOM.
  useEffect(() => {
    if (phase !== 'done' || !markMounted) return;
    const t = window.setTimeout(() => setMarkMounted(false), MARK_OUT_MS);
    return () => window.clearTimeout(t);
  }, [phase, markMounted]);

  const cls = ['aw', phase === 'on' ? 'is-on' : '', phase === 'done' ? 'is-done' : '', className]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={rootRef} className={cls}>
      <span className="aw-wm">
        <BrandLogo
          id={id}
          variants={variants}
          uppercase={uppercase}
          animation="idle"
          size={size}
          split={phase !== 'done'}
        />
      </span>
      {/* Знак «am» — поверх заголовка, в той же строке (absolute, раскладку не сдвигает) */}
      {markMounted && (
        <span className="aw-mark" aria-hidden="true">
          <span className="aw-mark-in">
            <AmMark size="100%" tone="light" motion="none" />
          </span>
        </span>
      )}
      {phase !== 'done' && (
        <>
          <span className="aw-drone" aria-hidden="true">
            <span className="aw-drone-y">
              <span className="aw-drone-dot" />
            </span>
          </span>
          <span className="aw-glint" aria-hidden="true" />
        </>
      )}
    </div>
  );
}
