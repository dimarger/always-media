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

// Security Shield types
export type SecurityStatus =
  | 'allowed'
  | 'rate_limited'
  | 'blocked_ip'
  | 'honeypot'
  | 'fast_submit'
  | 'duplicate_spam'
  | 'turnstile_failed';

export type BanType = 'auto_rate_limit' | 'auto_honeypot' | 'auto_flood' | 'manual';

export interface SecuritySettings {
  id: number;
  max_requests_per_10m: number;
  max_requests_per_24h: number;
  auto_ban_duration_hours: number;
  enable_honeypot: boolean;
  enable_telegram_alerts: boolean;
  under_attack_mode: boolean;
  updated_at: string;
}

export interface BlockedIp {
  id: string;
  ip_address: string;
  reason: string | null;
  ban_type: BanType;
  expires_at: string | null;
  is_active: boolean;
  attempts_blocked: number;
  created_at: string;
  updated_at: string;
}

export interface SecurityLog {
  id: string;
  created_at: string;
  ip_address: string;
  ip_subnet: string | null;
  country: string | null;
  user_agent: string | null;
  endpoint: string;
  action_status: SecurityStatus;
  payload_fingerprint: string | null;
  details: Record<string, unknown> | null;
}

export interface SecurityStats {
  total_24h: number;
  total_7d: number;
  blocked_24h: number;
  blocked_7d: number;
  active_bans: number;
  by_status_24h: Partial<Record<SecurityStatus, number>>;
  by_status_7d: Partial<Record<SecurityStatus, number>>;
  hourly: Array<{ hour: string; allowed: number; blocked: number }>;
}
