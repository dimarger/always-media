import type { ReactNode } from 'react';

/**
 * Новая ревизия логотипов always.media — строго ЗАГЛАВНЫЕ (AM / A.M / ALWAYS.MEDIA).
 *
 * Почему так: прошлые варианты в нижнем регистре (ligature «am» + дуга) заказчик
 * забраковал — они читались как логотип Amazon (строчная a + стрелка-улыбка).
 * Здесь нет ни одной строчной буквы, ни одной дуги/стрелки снизу: только прямые
 * геометрические грани, окружность-объектив и аккуратная сигнальная точка #F43B39.
 *
 * Каждый логотип:
 *  - `viewBox` — полная версия (шапка, футер, обложки);
 *  - `markViewBox` + `renderMark` — компактный знак для кольца в hero и favicon;
 *  - `render(uid)` / `renderMark(uid)` — SVG-содержимое (uid нужен для <mask>);
 *  - акцентная группа помечена классом `ulp-accent`: её сдвигает ползунок Accent Offset
 *    (CSS-переменная --acc задаётся на корневом <svg>).
 * Основной цвет — currentColor (наследует тон шапки/футера), акцент — #F43B39.
 */

export const LOGO_ACCENT = '#F43B39';

const FONT = "Inter, 'Helvetica Neue', Arial, sans-serif";

export interface LogoDef {
  id: string;
  /** Номер для карточки и чата: «вариант №3» (у showcase — оригинальный номер 11…29). */
  num: number;
  name: string;
  ru: string;
  viewBox: string;
  markViewBox: string;
  /** Базовая высота логотипа в шапке при Scale = 100% (px). */
  headerHeight: number;
  render: (uid: string) => ReactNode;
  renderMark: (uid: string) => ReactNode;
  /** 'caps' — новые варианты 01–08; 'showcase' — отобранные из top20_logo_showcase.html. */
  group?: 'caps' | 'showcase';
  /** Оригинальный номер из showcase (11, 12, 13, 14, 15, 29). */
  showcaseNum?: number;
  /** Оригинальная версия со строчной «am» — для тумблера UPPERCASE / lowercase. */
  renderOriginal?: (uid: string) => ReactNode;
  renderMarkOriginal?: (uid: string) => ReactNode;
}

/* ------------------------------------------------------------------ */
/* 01 · AM Geometric Sharp                                             */
/* Остроугольная Λ без перемычки + M; красная «линза» в просвете A.    */
/* ------------------------------------------------------------------ */
const A_SHARP = 'M28 10 L50 56 H42 L28 26.8 L14 56 H6 Z';
const M_SHARP = 'M58 56 V10 H68 L81 34 L94 10 H104 V56 H96 V24 L81 50 L66 24 V56 Z';
const RENDER_01 = () => (
  <>
    <path fill="currentColor" d={A_SHARP} />
    <path fill="currentColor" d={M_SHARP} />
    <g className="ulp-accent">
      <circle cx="28" cy="41.5" r="5" fill={LOGO_ACCENT} />
    </g>
  </>
);

/* ------------------------------------------------------------------ */
/* 02 · AM Viewfinder                                                  */
/* AM внутри угловых скобок видоискателя + REC-точка.                  */
/* ------------------------------------------------------------------ */
const RENDER_02 = () => (
  <>
    <path
      d="M6 26 V6 H26 M114 6 H134 V26 M6 54 V74 H26 M114 74 H134 V54"
      fill="none"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinecap="butt"
      strokeLinejoin="miter"
    />
    <path fill="currentColor" d="M47 24 L59 56 H53 L47 40 L41 56 H35 Z" />
    <path fill="currentColor" d="M69 56 V24 H76 L87 44 L98 24 H105 V56 H99 V35 L87 56 L75 35 V56 Z" />
    <g className="ulp-accent">
      <circle cx="121" cy="40" r="4.2" fill={LOGO_ACCENT} />
    </g>
  </>
);
const RENDER_02_MARK = () => (
  <>
    <path fill="currentColor" d="M17 4 L29 36 H23 L17 20 L11 36 H5 Z" />
    <path fill="currentColor" d="M39 36 V4 H46 L57 24 L68 4 H75 V36 H69 V15 L57 36 L45 15 V36 Z" />
    <g className="ulp-accent">
      <circle cx="17" cy="27" r="3.1" fill={LOGO_ACCENT} />
    </g>
  </>
);

/* ------------------------------------------------------------------ */
/* 03 · A·M Dot Matrix                                                 */
/* Монолинейные A и M с круглой фокус-точкой между буквами.            */
/* ------------------------------------------------------------------ */
const RENDER_03 = () => (
  <>
    <path
      d="M16 53 L32 15 L48 53"
      fill="none"
      stroke="currentColor"
      strokeWidth="7.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M74 53 V15 L96 41 L118 15 V53"
      fill="none"
      stroke="currentColor"
      strokeWidth="7.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <g className="ulp-accent">
      <circle cx="61" cy="43" r="5.4" fill={LOGO_ACCENT} />
    </g>
  </>
);

/* ------------------------------------------------------------------ */
/* 04 · ALWAYS.MEDIA Clean Caps                                        */
/* Строгий wordmark: плотный трекинг, заглавные, красная точка.        */
/* ------------------------------------------------------------------ */
const RENDER_04 = () => (
  <>
    <text
      x="2"
      y="46"
      fill="currentColor"
      fontFamily={FONT}
      fontWeight="700"
      fontSize="40"
      letterSpacing="-1.4"
      textLength="148"
      lengthAdjust="spacing"
    >
      ALWAYS
    </text>
    <g className="ulp-accent">
      <circle cx="160" cy="42.4" r="4.5" fill={LOGO_ACCENT} />
    </g>
    <text
      x="170"
      y="46"
      fill="currentColor"
      fontFamily={FONT}
      fontWeight="700"
      fontSize="40"
      letterSpacing="-1.4"
      textLength="118"
      lengthAdjust="spacing"
    >
      MEDIA
    </text>
  </>
);
const RENDER_04_MARK = () => (
  <>
    <text x="2" y="46" fill="currentColor" fontFamily={FONT} fontWeight="700" fontSize="42" letterSpacing="-1.2" textLength="30" lengthAdjust="spacing">
      A
    </text>
    <g className="ulp-accent">
      <circle cx="41" cy="42.4" r="4.6" fill={LOGO_ACCENT} />
    </g>
    <text x="50" y="46" fill="currentColor" fontFamily={FONT} fontWeight="700" fontSize="42" letterSpacing="-1.2" textLength="39" lengthAdjust="spacing">
      M
    </text>
  </>
);

/* ------------------------------------------------------------------ */
/* 05 · AM Minimal Horizon                                             */
/* AM над тончайшей линией горизонта; красный маркер на линии.         */
/* ------------------------------------------------------------------ */
const RENDER_05 = () => (
  <>
    <path fill="currentColor" d="M41 12 L59 48 H53 L41 24 L29 48 H23 Z" />
    <path fill="currentColor" d="M73 48 V12 H80 L97 37 L114 12 H121 V48 H115 V25 L97 48 L79 25 V48 Z" />
    <line x1="4" y1="55" x2="140" y2="55" stroke="currentColor" strokeWidth="1.4" />
    <g className="ulp-accent">
      <circle cx="131" cy="55" r="3.4" fill={LOGO_ACCENT} />
    </g>
  </>
);

/* ------------------------------------------------------------------ */
/* 06 · AM Circle-Line Fusion                                          */
/* Окружность + прямые грани монограммы; красный узел на орбите.       */
/* ------------------------------------------------------------------ */
const RENDER_06 = () => (
  <>
    <circle cx="36" cy="36" r="33.2" fill="none" stroke="currentColor" strokeWidth="3.4" />
    <path fill="currentColor" d="M25 21 L37 51 H32 L25 33.5 L18 51 H13 Z" />
    <path fill="currentColor" d="M43 51 V21 H47.6 L51 33 L54.4 21 H59 V51 H54.6 V31.5 L51 43.5 L47.4 31.5 V51 Z" />
    <g className="ulp-accent">
      <circle cx="59.5" cy="12.5" r="4.2" fill={LOGO_ACCENT} />
    </g>
  </>
);

/* ------------------------------------------------------------------ */
/* 07 · A.M Split Signal                                               */
/* Плотные A.M со стенсил-срезом (mask) и красной точкой.              */
/* ------------------------------------------------------------------ */
const RENDER_07 = (uid: string) => {
  const mid = `ulpm-${uid}`;
  return (
    <>
      <defs>
        <mask id={mid} maskUnits="userSpaceOnUse" x="0" y="0" width="132" height="64">
          <rect width="132" height="64" fill="#000" />
          <g fill="#fff">
            <path d={A_SHARP} />
            <rect x="17.5" y="38" width="21" height="6.5" />
            <path d={M_SHARP} />
          </g>
          <rect x="-30" y="30" width="200" height="4.5" fill="#000" transform="rotate(-16 66 32)" />
        </mask>
      </defs>
      <rect width="132" height="64" fill="currentColor" mask={`url(#${mid})`} />
      <g className="ulp-accent">
        <circle cx="118" cy="49" r="4.8" fill={LOGO_ACCENT} />
      </g>
    </>
  );
};

/* ------------------------------------------------------------------ */
/* 08 · AM × ALWAYS.MEDIA Lockup                                       */
/* Горизонтальный лок-ап: монограмма, делитель, двухстрочный wordmark. */
/* ------------------------------------------------------------------ */
const A_LOCK = 'M24 11 L43 54 H36 L24 26.8 L12 54 H5 Z';
const M_LOCK = 'M52 54 V11 H61.5 L72.5 33 L83.5 11 H93 V54 H86.5 V24 L72.5 48 L58.5 24 V54 Z';
const RENDER_08 = () => (
  <>
    <path fill="currentColor" d={A_LOCK} />
    <path fill="currentColor" d={M_LOCK} />
    <line x1="110" y1="13" x2="110" y2="52" stroke="currentColor" strokeWidth="1.4" opacity="0.35" />
    <text x="122" y="32" fill="currentColor" fontFamily={FONT} fontWeight="700" fontSize="27" letterSpacing="-0.2" textLength="114" lengthAdjust="spacing">
      ALWAYS
    </text>
    <text x="122" y="54" fill="currentColor" fontFamily={FONT} fontWeight="700" fontSize="27" letterSpacing="-0.2" textLength="86" lengthAdjust="spacing">
      MEDIA
    </text>
    <g className="ulp-accent">
      <circle cx="217" cy="50.6" r="3.6" fill={LOGO_ACCENT} />
    </g>
  </>
);
const RENDER_08_MARK = () => (
  <>
    <path fill="currentColor" d={A_LOCK} />
    <path fill="currentColor" d={M_LOCK} />
    <g className="ulp-accent">
      <circle cx="24" cy="39.5" r="3.6" fill={LOGO_ACCENT} />
    </g>
  </>
);

export const LOGOS: readonly LogoDef[] = [
  {
    id: '01',
    num: 1,
    name: 'AM Geometric Sharp',
    ru: 'Остроугольная монограмма Λ без перемычки + M, красная линза в просвете A',
    viewBox: '0 0 110 64',
    markViewBox: '0 0 110 64',
    headerHeight: 32,
    render: RENDER_01,
    renderMark: RENDER_01,
  },
  {
    id: '02',
    num: 2,
    name: 'AM Viewfinder',
    ru: 'AM в угловых скобках видоискателя камеры, REC-точка справа',
    viewBox: '0 0 140 80',
    markViewBox: '0 0 80 44',
    headerHeight: 38,
    render: RENDER_02,
    renderMark: RENDER_02_MARK,
  },
  {
    id: '03',
    num: 3,
    name: 'A·M Dot Matrix',
    ru: 'Монолинейные A и M с круглой фокус-точкой между буквами',
    viewBox: '0 0 128 64',
    markViewBox: '0 0 128 64',
    headerHeight: 30,
    render: RENDER_03,
    renderMark: RENDER_03,
  },
  {
    id: '04',
    num: 4,
    name: 'ALWAYS.MEDIA Clean Caps',
    ru: 'Строгий wordmark заглавными: плотный трекинг в стиле Apple, красная точка',
    viewBox: '0 0 292 64',
    markViewBox: '0 0 92 64',
    headerHeight: 26,
    render: RENDER_04,
    renderMark: RENDER_04_MARK,
  },
  {
    id: '05',
    num: 5,
    name: 'AM Minimal Horizon',
    ru: 'AM над тончайшей линией горизонта, красный маркер на линии',
    viewBox: '0 0 144 64',
    markViewBox: '0 0 144 64',
    headerHeight: 32,
    render: RENDER_05,
    renderMark: RENDER_05,
  },
  {
    id: '06',
    num: 6,
    name: 'AM Circle-Line Fusion',
    ru: 'Окружность-объектив + прямые грани монограммы, красный узел на орбите',
    viewBox: '0 0 72 72',
    markViewBox: '0 0 72 72',
    headerHeight: 38,
    render: RENDER_06,
    renderMark: RENDER_06,
  },
  {
    id: '07',
    num: 7,
    name: 'A.M Split Signal',
    ru: 'Плотные A.M со стенсил-срезом и красной точкой',
    viewBox: '0 0 132 64',
    markViewBox: '0 0 132 64',
    headerHeight: 32,
    render: RENDER_07,
    renderMark: RENDER_07,
  },
  {
    id: '08',
    num: 8,
    name: 'AM × ALWAYS.MEDIA Lockup',
    ru: 'Горизонтальный лок-ап: монограмма, делитель, двухстрочный ALWAYS / MEDIA',
    viewBox: '0 0 228 64',
    markViewBox: '0 0 98 64',
    headerHeight: 34,
    render: RENDER_08,
    renderMark: RENDER_08_MARK,
  },
];

export const LOGO_IDS = LOGOS.map((l) => l.id);

export function getLogo(id: string | null | undefined): LogoDef {
  return LOGOS.find((l) => l.id === id) ?? LOGOS[0];
}

export function isNewLogoId(v: unknown): v is string {
  return typeof v === 'string' && LOGOS.some((l) => l.id === v);
}
