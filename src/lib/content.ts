/**
 * Тексты публичного сайта, взятые ДОСЛОВНО из брендинг.html.
 * Редактируемые тексты (hero, one take, контакты) живут в site_settings.
 *
 * Пары терминов — из раздела «05 · Language» («Aviation words, where they fit. No costume.»):
 *   Boarding pass → The quote · Flight plan → The package · Departures → New work
 *   Now boarding → A launch · Cleared → Approved cut
 */
export const PLACEHOLDER = '[Заполнить в /admin]';

export const COPY = {
  tagline: 'Book your flight.',
  /** Фирменный слоган (принцип брендбука) — над кнопкой в hero. */
  slogan: 'Modest words. Spectacular footage.',
  /** Короткая подпись под вордмарком в шапке (антиква-курсив, без «техно-слоганов»). */
  headerTag: 'One flight. No cuts.',
  /** Вращающееся кольцо поверх видео в hero: только бренд (фраза — отдельной строкой). */
  heroRing: 'ALWAYS.MEDIA + ALWAYS.MEDIA + ALWAYS.MEDIA + ALWAYS.MEDIA + ',
  /** Отдельная фраза в hero (антиква-курсив, слева над кнопкой). */
  freedom: 'We create freedom.',
  ctaLabel: 'Book your flight',
  work: { tag: 'New work', title: 'Departures.' },
  plans: { tag: 'The package', title: 'Flight plan.' },
  booking: { tag: 'The quote', title: 'Boarding pass.' },
  boarded: 'Now boarding',
  backToTop: 'Back to the top',
  // Вторая страница (/#/work): заголовки — из брифа, теги — из «Language»
  positioning: { title: 'One flight through your project.' },
  flights: { tag: 'New work', title: 'Selected flights.' },
  process: {
    tag: 'The package',
    title: 'Flight plan.',
    steps: [
      { n: '01', name: 'Brief' },
      { n: '02', name: 'Flight' },
      { n: '03', name: 'Delivery' },
    ],
  },
  departure: {
    title: 'Ready for departure.',
    items: ['Project', 'Location', 'Timeline', 'Contact'],
  },
  // Страница /#/showreel (5 новых блоков)
  showreel: { tag: 'New work', title: 'Showreel.' },
  grade: { tag: 'Post-production', title: 'D-Log vs. Grade.' },
  fleet: { tag: 'The fleet', title: 'Capabilities.' },
  compliance: { tag: 'Compliance', title: 'Compliance & safety.' },
  book: { tag: 'The quote', title: 'Book your flight.' },
  // Поля посадочного талона из брендбука
  pass: {
    label: 'Boarding pass',
    passenger: 'Passenger',
    plan: 'Flight plan',
    gate: 'Gate',
    from: 'From',
    boarding: 'Boarding',
    boardingValue: 'Now',
    seat: 'Seat',
    seatValue: 'Front row',
    flight: 'Flight',
    to: 'GO',
  },
} as const;

/** Шрифты иврита из брендбука («Hebrew text uses a free Google font») */
export const HEBREW_FONTS = ['Heebo', 'Assistant', 'Rubik', 'Noto Sans Hebrew', 'Frank Ruhl Libre'] as const;
