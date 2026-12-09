import { useCallback, useEffect, useState } from 'react';
import { normalizeLogoVariants, isLogoId } from '../components/BrandLogo';
import { DEFAULT_PACKAGES, DEFAULT_PROJECTS, DEFAULT_SETTINGS } from '../lib/defaults';
import { errorMessage, supabase } from '../lib/supabase';
import type { Package, Project, SiteSettings } from '../lib/types';

export function normalizeSettings(row: Partial<SiteSettings> | null | undefined): SiteSettings {
  const merged = { ...DEFAULT_SETTINGS, ...(row ?? {}) } as SiteSettings;
  merged.logo_variants = normalizeLogoVariants(row?.logo_variants);
  merged.active_logo = isLogoId(merged.active_logo) ? merged.active_logo : '01';
  return merged;
}

export interface SiteData {
  settings: SiteSettings;
  projects: Project[];
  packages: Package[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useSiteData(): SiteData {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [projects, setProjects] = useState<Project[]>(supabase ? [] : DEFAULT_PROJECTS);
  const [packages, setPackages] = useState<Package[]>(supabase ? [] : DEFAULT_PACKAGES);
  const [loading, setLoading] = useState<boolean>(Boolean(supabase));
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    setLoading(true);
    (async () => {
      try {
        const [s, pr, pk] = await Promise.all([
          supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
          supabase.from('projects').select('*').eq('is_published', true).order('sort_order', { ascending: true }),
          supabase.from('packages').select('*').eq('is_published', true).order('sort_order', { ascending: true }),
        ]);
        if (!alive) return;
        if (s.error) throw s.error;
        if (pr.error) throw pr.error;
        if (pk.error) throw pk.error;
        setSettings(normalizeSettings(s.data as Partial<SiteSettings> | null));
        setProjects((pr.data ?? []) as Project[]);
        setPackages((pk.data ?? []) as Package[]);
        setError(null);
      } catch (e) {
        if (!alive) return;
        // Сайт не должен «падать»: показываем стартовые данные
        setError(errorMessage(e));
        setPackages(DEFAULT_PACKAGES);
        setProjects(DEFAULT_PROJECTS);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { settings, projects, packages, loading, error, reload };
}

/** Применяет шрифт иврита (CSS-переменная --he-font). */
export function useHebrewFont(font: string): void {
  useEffect(() => {
    document.documentElement.style.setProperty('--he-font', `'${font}'`);
  }, [font]);
}
