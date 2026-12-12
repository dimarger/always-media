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
  /** Кегль знака «am». По умолчанию — как в hero. */
  markSize?: number | string;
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
 * AmWordmark — из знака «am» по буквам вырастает фраза «always.media».
 *
 * Один красный dot (брендбук: «One dot moves. Never two.») играет все роли:
 *   0.0–0.9 c   знак «am» приподнимается (lift-off), точка на месте;
 *   ~0.9 c      точка знака срывается и становится FPV-дроном;
 *   1.3–2.2 c   дрон проходит НАД фразой, буквы одна за другой выходят из блюра;
 *   ~2.6 c      дрон садится на сигнальную точку вордмарка (точка / i-dot / пропеллер);
 *   2.7–3.4 c   мини-блик в точке посадки;
 *   ~3.6 c      знак «am» (уже без точки) гаснет и схлопывается, затем размонтируется —
 *               в hero остаётся один логотип (монограмма живёт в хедере/футере).
 *
 * Фазы: wait (ждём шрифты и данные) → on (играем) → done. Интро играет один раз
 * за жизнь компонента: ре-рендеры его не перезапускают. Клик/тап/клавиша — пропуск
 * (знак «am» при этом тоже уходит).
 * Изменение раскладки во время полёта (поворот экрана, resize) — тоже пропуск, чтобы
 * дрон не приземлился мимо точки.
 *
 * Буквы режет сам BrandLogo (prop split) — DOM, которым владеет React, мы не трогаем.
 */

type Phase = 'wait' | 'on' | 'done';

/** Последняя анимация (блик) заканчивается на 3.4 c — с запасом. */
const INTRO_MS = 3600;
/** Не дольше этого ждём шрифты и Supabase. */
const READY_TIMEOUT_MS = 2500;
/** Знак «am» гаснет и схлопывается (CSS .aw.is-done .aw-mark), потом размонтируется. */
const MARK_OUT_MS = 650;

/**
 * Точка знака в долях бокса AmMark: центр (784.8, 405), r = 30.33 после FIT = 1.55
 * относительно (512, 512) → (934.84, 346.15), r = 47.01 в viewBox 1024.
 */
const MARK_DOT = { x: 934.84 / 1024, y: 346.15 / 1024, d: 94.02 / 1024 };

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Центр видимого глифа «.» внутри inline-block .stop. Центр самого бокса — это
 * середина строки, а точка сидит на базовой линии (на ~0.3em ниже): берём метрики шрифта
 * из canvas. Без fontBoundingBox* (старые браузеры) — запасной вариант по боксу.
 */
function periodInk(el: HTMLElement): { x: number; y: number } {
  const box = el.getBoundingClientRect();
  const fallback = { x: box.left + box.width / 2, y: box.top + box.height * 0.72 };
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return fallback;
  const cs = getComputedStyle(el);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = ctx.measureText('.');
  const fA = m.fontBoundingBoxAscent;
  const fD = m.fontBoundingBoxDescent;
  if (!fA || fD === undefined) return fallback;
  // line-height: 1 → полуинтерлиньяж делит разницу между высотой бокса и высотой шрифта.
  const baseline = box.top + (box.height - (fA + fD)) / 2 + fA;
  return {
    x: box.left + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
    y: baseline - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
  };
}

export default function AmWordmark({
  id = '01',
  variants,
  uppercase,
  markSize = 'clamp(76px, 9vw, 140px)',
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

  /** Замер траектории дрона. Вызывается до .is-on — на буквах ещё нет transform. */
  const measure = useCallback((): boolean => {
    const root = rootRef.current;
    if (!root) return false;

    const mark = root.querySelector<HTMLElement>('.am-mark');
    const wm = root.querySelector<HTMLElement>('.wm');
    const sig = root.querySelector<HTMLElement>('.wm .stop, .wm .dot, .wm .pw');
    if (!mark || !wm || !sig) return false;

    // Знак в этот момент ещё в подъёме (am-rise) — его мерим по раскладке (offset*),
    // transform на неё не влияет.
    const at = (el: HTMLElement, axis: 'x' | 'y') => {
      let sum = 0;
      let node: HTMLElement | null = el;
      while (node && node !== root) {
        sum += axis === 'x' ? node.offsetLeft : node.offsetTop;
        node = node.offsetParent as HTMLElement | null;
      }
      return sum;
    };
    const mw = mark.offsetWidth;
    const mh = mark.offsetHeight || mw;
    if (!mw) return false;
    const d0x = at(mark, 'x') + mw * MARK_DOT.x;
    const d0y = at(mark, 'y') + mh * MARK_DOT.y;
    const dd = Math.max(8, mw * MARK_DOT.d);

    // Вордмарк не трансформирован — его мерим по rect (точнее для inline и SVG).
    const r = root.getBoundingClientRect();
    const w = wm.getBoundingClientRect();
    const wx = w.left - r.left;
    const wy = w.top - r.top;

    let sx: number;
    let sy: number;
    if (sig.classList.contains('stop')) {
      const p = periodInk(sig);
      sx = p.x - r.left;
      sy = p.y - r.top;
    } else {
      // i-dot — сам кружок; пропеллер — его SVG (бокс .pw выше иконки на всю строку).
      // Вращение пропеллера центр bounding box не сдвигает.
      const target = sig.querySelector('svg') ?? sig;
      const b = target.getBoundingClientRect();
      sx = b.left + b.width / 2 - r.left;
      sy = b.top + b.height / 2 - r.top;
    }

    // Линия полёта — в зазоре между знаком и фразой (над буквами).
    const gap = wy - (at(mark, 'y') + mh);
    const flyY = wy - Math.min(30, Math.max(13, gap * 0.5));

    // На узком экране дрон летит по видимой части и не уезжает за край.
    const vw = document.documentElement.clientWidth;
    const minX = -r.left + 8;
    const maxX = vw - r.left - 8;
    const clampX = (x: number) => Math.min(maxX, Math.max(minX, x));

    const set = (k: string, v: number) => root.style.setProperty(k, `${v.toFixed(1)}px`);
    set('--dd', dd);
    set('--d0x', d0x);
    set('--d0y', d0y);
    set('--d1x', clampX(wx - 8));
    set('--d1y', flyY);
    set('--d2x', clampX(wx + w.width + 8));
    set('--d2y', flyY);
    set('--d3x', clampX(sx));
    set('--d3y', sy);
    return true;
  }, []);

  // 1. Шрифты (ширина фразы от них зависит) + страховочный таймер.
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

  // 4. После финала (или пропуска) знак «am» догасает и уходит из DOM.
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
      {markMounted && (
        <span className="aw-mark" aria-hidden="true">
          <span className="aw-mark-in">
            <AmMark size={markSize} tone="light" motion="orbit" intro />
          </span>
        </span>
      )}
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
      {phase !== 'done' && (
        <>
          <span className="aw-drone" aria-hidden="true" />
          <span className="aw-glint" aria-hidden="true" />
        </>
      )}
    </div>
  );
}
