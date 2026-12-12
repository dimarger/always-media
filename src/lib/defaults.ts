import { DEFAULT_LOGO_VARIANTS } from '../components/BrandLogo';
import { PLACEHOLDER } from './content';
import type { Package, Project, SiteSettings } from './types';

/** Зеркало стартовых данных из supabase/schema.sql — используется, пока Supabase не подключён. */
export const DEFAULT_SETTINGS: SiteSettings = {
  id: 1,
  active_logo: '01',
  logo_variants: DEFAULT_LOGO_VARIANTS,
  logo_case: 'lower',
  hebrew_font: 'Heebo',
  hero_title: 'Modest words. Spectacular footage.',
  hero_subtitle: 'One flight through your project. No cuts.',
  hero_cta_label: 'Book your flight',
  hero_video_url: PLACEHOLDER,
  hero_poster_url: PLACEHOLDER,
  onetake_title: 'One take.',
  onetake_text: 'The signature. Start to finish, one flight.',
  showreel_url: PLACEHOLDER,
  showreel_poster_url: PLACEHOLDER,
  contact_whatsapp: PLACEHOLDER,
  contact_phone: PLACEHOLDER,
  contact_email: PLACEHOLDER,
  contact_instagram: PLACEHOLDER,
  city: 'Haifa',
};

export const DEFAULT_PACKAGES: Package[] = [
  { id: 'film', code: 'film', name: 'Film', subtitle: 'Flight plan', description: PLACEHOLDER, features: ['Film'], price_label: PLACEHOLDER, is_published: true, sort_order: 10 },
  { id: 'film_page', code: 'film_page', name: 'Film + Page', subtitle: 'Flight plan', description: PLACEHOLDER, features: ['Film', 'Landing page'], price_label: PLACEHOLDER, is_published: true, sort_order: 20 },
  { id: 'full', code: 'full', name: 'Full package', subtitle: 'Flight plan', description: PLACEHOLDER, features: ['Film', 'Landing page', 'Campaign'], price_label: PLACEHOLDER, is_published: true, sort_order: 30 },
];

export const DEFAULT_PROJECTS: Project[] = [10, 20, 30].map((n) => ({
  id: `draft-${n}`,
  title: PLACEHOLDER,
  client: PLACEHOLDER,
  category: PLACEHOLDER,
  description: PLACEHOLDER,
  video_source: 'link',
  video_url: '',
  poster_url: '',
  is_published: true,
  sort_order: n,
}));
