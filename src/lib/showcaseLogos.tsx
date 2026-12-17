import type { ReactNode } from 'react';
import { LOGO_ACCENT, type LogoDef } from './logos';
import {
  SHOWCASE_ART_11_FULL,
  SHOWCASE_ART_11_MARK,
  SHOWCASE_ART_12_FULL,
  SHOWCASE_ART_12_MARK,
  SHOWCASE_ART_13_FULL,
  SHOWCASE_ART_13_MARK,
  SHOWCASE_ART_14_FULL,
  SHOWCASE_ART_14_MARK,
  SHOWCASE_ART_15_FULL,
  SHOWCASE_ART_15_MARK,
  SHOWCASE_ART_29_FULL,
  SHOWCASE_ART_29_MARK,
} from './showcaseArt';

/**
 * 6 вариантов, отобранных заказчиком из top20_logo_showcase.html:
 * Showcase #11, #12, #13, #14, #15, #29.
 *
 * Для каждого доступны две версии (тумблер UPPERCASE / lowercase в Logo Switcher):
 *  - UPPERCASE — новая редакция в заглавных AM / ALWAYS.MEDIA: та же композиция
 *    (крыло, траектория, срез, REC-точка, шлейф, киль), но буквы A и M построены
 *    заново на прямых остроугольных гранях — без строчной «am» и без дуг снизу,
 *    чтобы не было ассоциаций с Amazon;
 *  - lowercase — оригинал из showcase (строчная лигатура «am» + тонкий wordmark).
 *
 * `viewBox` — полная композиция (футер, обложка, карточки), `markViewBox` —
 * компактный знак без wordmark (шапка, кольцо hero, билет, favicon).
 */

const CAPS_FONT = "Inter, 'Helvetica Neue', Arial, sans-serif";
const ACC = LOGO_ACCENT;

/** Оригинальное artwork из showcase (строчная «am»), uid — для уникальных id <mask>. */
function OriginalArt({ html, uid }: { html: string; uid: string }): ReactNode {
  return <g dangerouslySetInnerHTML={{ __html: html.replace(/__UID__/g, uid) }} />;
}

/**
 * Заглавная монограмма AM для showcase-редакций.
 * Локальный бокс 0..178 × 0..82 (baseline y=82): остроугольная A с прямой
 * перекладиной (без скруглений и стрелки снизу) + острый M. Наклон задаётся
 * снаружи через skewX(-10), чтобы попасть в италик-динамику Solen.
 */
function AmCaps({ transform }: { transform: string }) {
  return (
    <g transform={transform} fill="currentColor">
      <path fillRule="evenodd" d="M40 0 L78 82 H2 Z M40 25.9 L66 82 H14 Z" />
      <rect x="17" y="52" width="46" height="11" />
      <path d="M92 82 V0 H106 L135 44 L164 0 H178 V82 H166 V24 L135 68 L104 24 V82 Z" />
    </g>
  );
}

/** Однострочный wordmark ALWAYS.MEDIA заглавными (Inter 500, плотный трекинг, красная точка). */
function CapsWordmark({
  x,
  y,
  size = 36,
  spacing = 3.2,
  skew = -10,
  anchor = 'middle',
}: {
  x: number;
  y: number;
  size?: number;
  spacing?: number;
  skew?: number;
  anchor?: 'start' | 'middle';
}) {
  return (
    <g transform={`translate(${x} ${y}) skewX(${skew})`}>
      <text
        x="0"
        y="0"
        textAnchor={anchor}
        fill="currentColor"
        fontFamily={CAPS_FONT}
        fontWeight="500"
        fontSize={size}
        letterSpacing={spacing}
      >
        ALWAYS<tspan fill={ACC}>.</tspan>MEDIA
      </text>
    </g>
  );
}

/** Двухстрочный wordmark ALWAYS / MEDIA (для #12 и #29). */
function CapsWordmarkStack({
  x,
  y1,
  y2,
  size = 26,
  spacing = 2.6,
  skew = -10,
}: {
  x: number;
  y1: number;
  y2: number;
  size?: number;
  spacing?: number;
  skew?: number;
}) {
  return (
    <g transform={`translate(${x} ${y1}) skewX(${skew})`}>
      <text x="0" y="0" fill="currentColor" fontFamily={CAPS_FONT} fontWeight="500" fontSize={size} letterSpacing={spacing}>
        ALWAYS
      </text>
      <text x="0" y={y2 - y1} fill="currentColor" fontFamily={CAPS_FONT} fontWeight="500" fontSize={size} letterSpacing={spacing}>
        MEDIA
      </text>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Showcase #11 · Italic: шлейф-крыло                                  */
/* 4 скоростные линии + наклонная AM + ALWAYS.MEDIA.                   */
/* ------------------------------------------------------------------ */
const S11_LINES = (
  <>
    <path d="M52 135.73L220.1 100" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M92 144.23L220.1 117" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M134 152.3L220.1 134" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <g className="ulp-accent">
      <path d="M178 159.95L220.1 151" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </>
);
const RENDER_11 = () => (
  <>
    {S11_LINES}
    <AmCaps transform="translate(252 78) skewX(-10)" />
    <CapsWordmark x={300} y={247} size={36} spacing={3.2} />
  </>
);
const RENDER_11_MARK = () => (
  <>
    {S11_LINES}
    <AmCaps transform="translate(252 78) skewX(-10)" />
  </>
);

/* ------------------------------------------------------------------ */
/* Showcase #12 · Пикирование FPV                                      */
/* Пунктирная траектория + крыло-дуга + AM, слева ALWAYS / MEDIA.      */
/* ------------------------------------------------------------------ */
const S12_DIVE = (
  <>
    <path
      d="M56 52C170 40 262 78 308 150"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray="1 7"
    />
    <g className="ulp-accent">
      <circle cx="310" cy="154" r="4.6" fill={ACC} />
    </g>
  </>
);
const S12_WING = (
  <>
    <path d="M326 120Q424.25 56.97 540 72Q427.31 70.63 326 120Z" fill="currentColor" />
    <path d="M354 120Q422.48 82.43 500 92" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </>
);
const RENDER_12 = () => (
  <>
    {S12_DIVE}
    {S12_WING}
    <AmCaps transform="translate(338 126) scale(0.9) skewX(-10)" />
    <CapsWordmarkStack x={86} y1={166} y2={204} size={26} spacing={2.6} skew={-10} />
  </>
);
const RENDER_12_MARK = () => (
  <>
    {S12_DIVE}
    {S12_WING}
    <AmCaps transform="translate(338 126) scale(0.9) skewX(-10)" />
  </>
);

/* ------------------------------------------------------------------ */
/* Showcase #13 · Аэродинамический разрез                              */
/* AM, рассечённая тремя наклонными потоками (стенсил-маска).          */
/* ------------------------------------------------------------------ */
const S13_FLOW = (
  <>
    <path d="M74 187.36L178.64 149.69" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M100 196L178.64 167.69" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M128 203.92L178.64 185.69" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    <g className="ulp-accent">
      <path d="M421.36 62.31L534 21.76" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M421.36 80.31L512 47.68" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M421.36 98.31L490 73.6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </>
);
const S13_MASK = (uid: string) => (
  <defs>
    <mask id={`s13m-${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="320">
      <rect width="600" height="320" fill="#fff" />
      <line x1="20" y1="206.8" x2="580" y2="5.2" stroke="#000" strokeWidth="3.2" />
      <line x1="20" y1="224.8" x2="580" y2="23.2" stroke="#000" strokeWidth="3.2" />
      <line x1="20" y1="242.8" x2="580" y2="41.2" stroke="#000" strokeWidth="3.2" />
    </mask>
  </defs>
);
const S13_AM = (uid: string) => (
  <>
    {S13_MASK(uid)}
    <g mask={`url(#s13m-${uid})`}>
      <AmCaps transform="translate(208 76) scale(1.05) skewX(-10)" />
    </g>
  </>
);
const RENDER_13 = (uid: string) => (
  <>
    {S13_AM(uid)}
    {S13_FLOW}
    <CapsWordmark x={300} y={244} size={36} spacing={3.2} />
  </>
);
const RENDER_13_MARK = (uid: string) => (
  <>
    {S13_AM(uid)}
    {S13_FLOW}
  </>
);

/* ------------------------------------------------------------------ */
/* Showcase #14 · REC-точка на конце крыла                             */
/* Крыло + AM + красная REC-точка; красная точка в wordmark.           */
/* ------------------------------------------------------------------ */
const S14_WING = (
  <>
    <path d="M201.56 90Q321.99 16.54 458 54Q323.94 30.41 201.56 90Z" fill="currentColor" />
    <path d="M235.56 90Q315.33 46.17 402 74" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </>
);
const S14_REC = (
  <g className="ulp-accent">
    <circle cx="472" cy="52" r="6.5" fill={ACC} />
    <circle cx="472" cy="52" r="12" fill="none" stroke={ACC} strokeWidth="1.2" opacity="0.55" />
  </g>
);
const RENDER_14 = () => (
  <>
    {S14_WING}
    <AmCaps transform="translate(230 94) scale(0.92) skewX(-10)" />
    {S14_REC}
    <CapsWordmark x={300} y={244} size={36} spacing={3.2} />
  </>
);
const RENDER_14_MARK = () => (
  <>
    {S14_WING}
    <AmCaps transform="translate(230 94) scale(0.92) skewX(-10)" />
    {S14_REC}
  </>
);

/* ------------------------------------------------------------------ */
/* Showcase #15 · Ступенчатый шлейф                                    */
/* Ступенчатые линии сужаются к AM, как смазанный кадр на скорости.    */
/* ------------------------------------------------------------------ */
const S15_TRAIL = (
  <>
    <path d="M52 98H219.07l10 -10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M82 114H219.07l10 -10" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M112 130H219.07l10 -10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M142 146H219.07l10 -10" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <g className="ulp-accent">
      <path d="M172 162H219.07l10 -10" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </>
);
const RENDER_15 = () => (
  <>
    {S15_TRAIL}
    <AmCaps transform="translate(262 90) scale(0.95) skewX(-10)" />
    <CapsWordmark x={300} y={247} size={36} spacing={3.2} />
  </>
);
const RENDER_15_MARK = () => (
  <>
    {S15_TRAIL}
    <AmCaps transform="translate(262 90) scale(0.95) skewX(-10)" />
  </>
);

/* ------------------------------------------------------------------ */
/* Showcase #29 · Вертикальный киль                                    */
/* Киль с косым срезом несёт AM как ливрею; справа ALWAYS / MEDIA.     */
/* ------------------------------------------------------------------ */
const S29_FIN = (
  <>
    <path d="M92 216L232 52L290 52L290 216Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <g className="ulp-accent">
      <path d="M268 52V216" fill="none" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="5 5" />
    </g>
  </>
);
const RENDER_29 = () => (
  <>
    {S29_FIN}
    <AmCaps transform="translate(170 164) scale(0.5) skewX(-10)" />
    <CapsWordmarkStack x={338} y1={158} y2={198} size={27} spacing={2.6} skew={0} />
  </>
);
const RENDER_29_MARK = () => (
  <>
    {S29_FIN}
    <AmCaps transform="translate(170 164) scale(0.5) skewX(-10)" />
  </>
);

export const SHOWCASE_LOGOS: readonly LogoDef[] = [
  {
    id: '11',
    num: 11,
    showcaseNum: 11,
    group: 'showcase',
    name: 'Italic: шлейф-крыло',
    ru: 'Четыре скоростные линии-крыло + наклонная AM; ALWAYS.MEDIA заглавными (UPPERCASE) или оригинал со строчной am',
    viewBox: '46 72 424 186',
    markViewBox: '44 70 398 100',
    headerHeight: 28,
    render: RENDER_11,
    renderMark: RENDER_11_MARK,
    renderOriginal: () => <OriginalArt html={SHOWCASE_ART_11_FULL} uid="" />,
    renderMarkOriginal: () => <OriginalArt html={SHOWCASE_ART_11_MARK} uid="" />,
  },
  {
    id: '12',
    num: 12,
    showcaseNum: 12,
    group: 'showcase',
    name: 'Пикирование FPV',
    ru: 'Пунктирная траектория пикирования, крыло-дуга и AM; слева двухстрочный ALWAYS / MEDIA',
    viewBox: '50 44 496 170',
    markViewBox: '50 44 496 164',
    headerHeight: 26,
    render: RENDER_12,
    renderMark: RENDER_12_MARK,
    renderOriginal: () => <OriginalArt html={SHOWCASE_ART_12_FULL} uid="" />,
    renderMarkOriginal: () => <OriginalArt html={SHOWCASE_ART_12_MARK} uid="" />,
  },
  {
    id: '13',
    num: 13,
    showcaseNum: 13,
    group: 'showcase',
    name: 'Аэродинамический разрез',
    ru: 'Монограмма AM, рассечённая тремя наклонными потоками воздуха (стенсил-маска), линии продолжаются за её пределы',
    viewBox: '68 16 474 236',
    markViewBox: '68 16 476 200',
    headerHeight: 30,
    render: RENDER_13,
    renderMark: RENDER_13_MARK,
    renderOriginal: (uid) => <OriginalArt html={SHOWCASE_ART_13_FULL} uid={uid} />,
    renderMarkOriginal: (uid) => <OriginalArt html={SHOWCASE_ART_13_MARK} uid={uid} />,
  },
  {
    id: '14',
    num: 14,
    showcaseNum: 14,
    group: 'showcase',
    name: 'REC-точка на конце крыла',
    ru: 'Крыло, AM и красная REC-точка на конце крыла; красная точка в wordmark. Accent Offset двигает REC-точку',
    viewBox: '134 36 356 218',
    markViewBox: '196 36 296 142',
    headerHeight: 32,
    render: RENDER_14,
    renderMark: RENDER_14_MARK,
    renderOriginal: () => <OriginalArt html={SHOWCASE_ART_14_FULL} uid="" />,
    renderMarkOriginal: () => <OriginalArt html={SHOWCASE_ART_14_MARK} uid="" />,
  },
  {
    id: '15',
    num: 15,
    showcaseNum: 15,
    group: 'showcase',
    name: 'Ступенчатый шлейф',
    ru: 'Ступенчатые линии крыла сужаются к AM, как смазанный кадр на скорости; ALWAYS.MEDIA заглавными',
    viewBox: '46 82 424 174',
    markViewBox: '46 82 400 92',
    headerHeight: 26,
    render: RENDER_15,
    renderMark: RENDER_15_MARK,
    renderOriginal: () => <OriginalArt html={SHOWCASE_ART_15_FULL} uid="" />,
    renderMarkOriginal: () => <OriginalArt html={SHOWCASE_ART_15_MARK} uid="" />,
  },
  {
    id: '29',
    num: 29,
    showcaseNum: 29,
    group: 'showcase',
    name: 'Вертикальный киль',
    ru: 'Вертикальное оперение с косым срезом несёт AM как ливрею; справа ALWAYS / MEDIA заглавными',
    viewBox: '86 46 388 176',
    markViewBox: '86 46 212 176',
    headerHeight: 38,
    render: RENDER_29,
    renderMark: RENDER_29_MARK,
    renderOriginal: () => <OriginalArt html={SHOWCASE_ART_29_FULL} uid="" />,
    renderMarkOriginal: () => <OriginalArt html={SHOWCASE_ART_29_MARK} uid="" />,
  },
];
