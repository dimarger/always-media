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
  ctaLabel: 'Book your flight',
  work: { tag: 'New work', title: 'Departures.' },
  plans: { tag: 'The package', title: 'Flight plan.' },
  booking: { tag: 'The quote', title: 'Boarding pass.' },
  boarded: 'Now boarding',
  backToTop: 'Back to the top',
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
