import type { LogoId, LogoVariants } from '../components/BrandLogo';

export type HebrewFont = 'Heebo' | 'Assistant' | 'Rubik' | 'Noto Sans Hebrew' | 'Frank Ruhl Libre';

export interface SiteSettings {
  id: number;
  active_logo: LogoId;
  logo_variants: LogoVariants;
  logo_case: 'lower' | 'upper';
  hebrew_font: HebrewFont;
  hero_title: string;
  hero_subtitle: string;
  hero_cta_label: string;
  hero_video_url: string;
  hero_poster_url: string;
  onetake_title: string;
  onetake_text: string;
  showreel_url: string;
  showreel_poster_url: string;
  contact_whatsapp: string;
  contact_phone: string;
  contact_email: string;
  contact_instagram: string;
  city: string;
  updated_at?: string;
}

export interface Project {
  id: string;
  title: string;
  client: string;
  category: string;
  description: string;
  video_source: 'upload' | 'link';
  video_url: string;
  poster_url: string;
  is_published: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface Package {
  id: string;
  code: string | null;
  name: string;
  subtitle: string;
  description: string;
  features: string[];
  price_label: string;
  is_published: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export type LeadStatus = 'new' | 'in_progress' | 'done' | 'spam';

export interface Lead {
  id: string;
  created_at: string;
  name: string;
  contact: string;
  city: string | null;
  plan: string | null;
  message: string | null;
  source: string;
  user_agent: string | null;
  status: LeadStatus;
  admin_note: string | null;
  notified_at: string | null;
}
