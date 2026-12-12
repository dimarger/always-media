import { PLACEHOLDER } from './content';

/**
 * =====================================================================
 *  КОНФИГ СТРАНИЦЫ /#/showreel — единственный файл, который нужно
 *  править, чтобы показать реальные рендеры.
 *
 *  Быстро прописать MP4:
 *    1) положи файл в public/  (напр. public/renders/chase-01.mp4)
 *    2) впиши путь в REELS ниже:  video: '/renders/chase-01.mp4'
 *    3) при желании — постер:     poster: '/renders/chase-01.jpg'
 *  Пустая строка ('') = заглушка [Заполнить в /admin].
 *
 *  Всё остальное (тексты блоков, параметры, опции формы) — здесь же,
 *  чтобы контент был в одном месте. Статические заголовки разделов
 *  живут в COPY (src/lib/content.ts).
 * =====================================================================
 */

/** Категории фильтров в сетке рендеров. */
export type ReelCategory = 'Car Chase' | 'Haifa & Coast' | 'Cinewhoop / Indoor';

export interface ReelClip {
  /** Стабильный id (используется в data-admin-key). */
  id: string;
  /** Название ролика — для модалки и доступности. */
  title: string;
  /** Лаконичный тег на карточке: локация или дрон. Пусто → показываем категорию. */
  tag: string;
  category: ReelCategory;
  /** Длительность карточки, например '0:35'. Пусто → «—». */
  duration: string;
  ratio: '16:9' | '9:16';
  /** Путь к MP4 (или ссылка YouTube/Vimeo). '' = карточка без превью. */
  video: string;
  /** Путь к постеру. '' = footage-градиент из брендбука. */
  poster: string;
}

/** Порядок и подписи фильтров. */
export const REEL_FILTERS = ['All', 'Car Chase', 'Haifa & Coast', 'Cinewhoop / Indoor'] as const;

/**
 * Рендеры. Замени заглушки на реальные файлы — карточки сразу получат
 * hover-превью (muted, loop) и кликабельный lightbox.
 */
export const REELS: ReelClip[] = [
  { id: 'r1', title: PLACEHOLDER, tag: PLACEHOLDER, category: 'Car Chase', duration: '', ratio: '16:9', video: '', poster: '' },
  { id: 'r2', title: PLACEHOLDER, tag: PLACEHOLDER, category: 'Car Chase', duration: '', ratio: '16:9', video: '', poster: '' },
  { id: 'r3', title: PLACEHOLDER, tag: PLACEHOLDER, category: 'Haifa & Coast', duration: '', ratio: '16:9', video: '', poster: '' },
  { id: 'r4', title: PLACEHOLDER, tag: PLACEHOLDER, category: 'Haifa & Coast', duration: '', ratio: '9:16', video: '', poster: '' },
  { id: 'r5', title: PLACEHOLDER, tag: PLACEHOLDER, category: 'Cinewhoop / Indoor', duration: '', ratio: '16:9', video: '', poster: '' },
  { id: 'r6', title: PLACEHOLDER, tag: PLACEHOLDER, category: 'Cinewhoop / Indoor', duration: '', ratio: '9:16', video: '', poster: '' },
];

/** Секция «D-Log vs. Color Grade»: один кадр, два слоя фильтрации. */
export const COMPARE = {
  /** Кадр для шторки: '/renders/grade-frame.jpg'. '' = footage-градиент. */
  image: '',
  raw: '2_D-LOG (Raw 10-bit Flat)',
  grade: 'always.media Final Grade',
  rawShort: 'RAW 10-BIT',
  gradeShort: 'FINAL GRADE',
};

/** Fleet & Capabilities — 3 карточки на графитовом фоне. */
export interface FleetUnit {
  id: string;
  name: string;
  text: string;
  /** 3 ключевых параметра в моноширинном стиле. */
  params: string[];
  /** Пример сценария — редактируется в /admin. */
  example: string;
}

export const FLEET: FleetUnit[] = [
  {
    id: 'chase5',
    name: '5" Custom Chase / Freestyle',
    text: 'Speed up to 140+ km/h, car chases, dynamic flythroughs and dives.',
    params: ['TOP SPEED · 140+ KM/H', 'MISSION · CAR CHASE', 'STYLE · FREESTYLE'],
    example: PLACEHOLDER,
  },
  {
    id: 'cinewhoop35',
    name: '3.5" Ducted Cinewhoop',
    text: 'Fully protected propellers — safe indoor shooting in offices, hotels and right next to people.',
    params: ['FRAMES · FULLY DUCTED', 'MISSION · INDOOR', 'PROXIMITY · NEAR PEOPLE'],
    example: PLACEHOLDER,
  },
  {
    id: 'avata360',
    name: 'DJI Avata / 360 Stabilized',
    text: 'Smooth coastal, architecture and real-estate panoramas.',
    params: ['STABILIZATION · 360°', 'MISSION · COAST / REAL ESTATE', 'LOOK · SMOOTH PANORAMAS'],
    example: PLACEHOLDER,
  },
];

/** Compliance & Safety — 4 пункта со 1px-сеткой на светлом фоне. */
export interface ComplianceItem {
  id: string;
  title: string;
  text: string;
}

export const COMPLIANCE: ComplianceItem[] = [
  {
    id: 'caai',
    title: 'CAAI Licensed Operations',
    text: 'Certified pilots and flight-zone approvals in Haifa and across Israel.',
  },
  {
    id: 'insurance',
    title: 'Full Liability Insurance',
    text: 'Commercial liability insurance on set.',
  },
  {
    id: 'proximity',
    title: 'Proximity & Indoor Protocol',
    text: 'Pre-flight checklist, protected ducted frames and shooting without stopping your processes.',
  },
  {
    id: 'delivery',
    title: '4K 10-bit + Gyroflow',
    text: 'Delivery as edited Reels or clean stabilized source files.',
  },
];

/** Конфигurator «Book Your Flight» — опции чипов (мультивыбор / выбор). */
export const BOOK = {
  steps: {
    types: { n: '01', label: 'Shoot type', hint: 'select all that apply' },
    region: { n: '02', label: 'Region', hint: '' },
    format: { n: '03', label: 'Delivery format', hint: '' },
    contacts: { n: '04', label: 'Contacts', hint: '' },
  },
  types: ['Real Estate / Hotel', 'Automotive / Chase', 'Indoor / Business', 'Event / Outdoor'],
  regions: ['Haifa & Carmel', 'Northern Israel', 'Tel Aviv & Center', 'Custom Location'],
  formats: ['Edited Reels (9:16)', 'Main Promo (16:9)', 'Raw 4K Footage'],
  summaryTitle: 'Request summary',
  submitNote: 'The request goes to /admin and the Telegram bot.',
};
