import { useEffect, useState } from 'react';
import BrandLogo, { LOGO_FONTS, LOGO_IDS, LOGO_MOTIONS, LOGO_VERSIONS, type LogoFontKey, type LogoId, type LogoMotion, type LogoVersion } from '../components/BrandLogo';
import { normalizeSettings } from '../hooks/useSiteData';
import { HEBREW_FONTS } from '../lib/content';
import { parseVideo } from '../lib/media';
import { errorMessage, requireSupabase } from '../lib/supabase';
import type { HebrewFont, SiteSettings } from '../lib/types';
import MediaInput from './MediaInput';
import { Card, Field, Notice } from './ui';

type TextKey =
  | 'hero_title' | 'hero_subtitle' | 'hero_cta_label' | 'onetake_title' | 'onetake_text'
  | 'contact_whatsapp' | 'contact_phone' | 'contact_email' | 'contact_instagram' | 'city';

export default function SettingsTab() {
  const [s, setS] = useState<SiteSettings | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<LogoMotion>('lift');
  const [previewKey, setPreviewKey] = useState(0);

  useEffect(() => {
    requireSupabase()
      .from('site_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) setErr(error.message);
        else setS(normalizeSettings(data as Partial<SiteSettings> | null));
      });
  }, []);

  if (!s) return err ? <Notice tone="error">{err}</Notice> : <p className="text-ink-3">Загрузка…</p>;

  const set = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) => {
    setOk(false);
    setS({ ...s, [k]: v });
  };
  const text = (k: TextKey) => ({ value: s[k], onChange: (e: { target: { value: string } }) => set(k, e.target.value) });
  const setVariant = (id: LogoId, patch: { version?: LogoVersion; font?: LogoFontKey }) =>
    set('logo_variants', { ...s.logo_variants, [id]: { ...s.logo_variants[id], ...patch } });

  async function save() {
    if (!s) return;
    setSaving(true);
    setErr(null);
    try {
      const { updated_at: _u, ...payload } = s;
      void _u;
      const { error } = await requireSupabase().from('site_settings').upsert({ ...payload, id: 1 });
      if (error) throw error;
      setOk(true);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const heroVideo = parseVideo(s.hero_video_url);

  return (
    <div className="grid gap-6 pb-24">
      <h1 className="text-3xl font-bold tracking-[-.03em]">Настройки бренда</h1>

      {/* ЛОГОТИП */}
      <Card className="grid gap-6">
        <div>
          <h2 className="text-xl font-bold">Активный логотип</h2>
          <p className="mt-1 text-sm text-ink-3">
            В брендбуке логотип определяется версией сигнала (Full stop / i-dot / Propeller) и шрифтом (4 кандидата). Номера 01 / 03 / 06 / 10 в брендбуке
            не описаны, поэтому для каждого номера ниже задаётся своя пара «версия + шрифт».
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {LOGO_IDS.map((id) => {
            const active = s.active_logo === id;
            const v = s.logo_variants[id];
            return (
              <div key={id} className={`grid gap-3 rounded-card border-2 p-4 transition-colors ${active ? 'border-graphite' : 'border-line-2'}`}>
                <button type="button" onClick={() => set('active_logo', id)} className="grid h-28 place-items-center rounded-xl bg-light" aria-pressed={active}>
                  <BrandLogo id={id} variants={s.logo_variants} uppercase={s.logo_case === 'upper'} animation="hover" size={26} />
                </button>
                <div className="flex items-center justify-between">
                  <b className="font-mono-brand">{id}</b>
                  {active ? <span className="tag">Активный</span> : (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => set('active_logo', id)}>Сделать активным</button>
                  )}
                </div>
                <select className="input input-sm" value={v.version} onChange={(e) => setVariant(id, { version: e.target.value as LogoVersion })} aria-label={`Версия ${id}`}>
                  {(Object.keys(LOGO_VERSIONS) as LogoVersion[]).map((k) => <option key={k} value={k}>{LOGO_VERSIONS[k]}</option>)}
                </select>
                <select className="input input-sm" value={v.font} onChange={(e) => setVariant(id, { font: e.target.value as LogoFontKey })} aria-label={`Шрифт ${id}`}>
                  {(Object.keys(LOGO_FONTS) as LogoFontKey[]).map((k) => <option key={k} value={k}>{LOGO_FONTS[k].name}</option>)}
                </select>
              </div>
            );
          })}
        </div>

        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <div className="bg-footage grid h-48 place-items-center rounded-card text-white">
            <BrandLogo key={previewKey} id={s.active_logo} variants={s.logo_variants} uppercase={s.logo_case === 'upper'} animation="intro" introDelay={300} motion={preview} size={56} />
          </div>
          <div className="grid gap-3">
            <Field label="Превью движения">
              <div className="seg">
                {(Object.keys(LOGO_MOTIONS) as LogoMotion[]).map((m) => (
                  <button key={m} type="button" className={preview === m ? 'on' : ''} onClick={() => { setPreview(m); setPreviewKey((k) => k + 1); }}>
                    {LOGO_MOTIONS[m]}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Регистр" hint="Брендбук: «Current lean: lowercase»">
              <div className="seg">
                <button type="button" className={s.logo_case === 'lower' ? 'on' : ''} onClick={() => set('logo_case', 'lower')}>lowercase</button>
                <button type="button" className={s.logo_case === 'upper' ? 'on' : ''} onClick={() => set('logo_case', 'upper')}>CAPITALS</button>
              </div>
            </Field>
            <Field label="Шрифт иврита">
              <select className="input input-sm" value={s.hebrew_font} onChange={(e) => set('hebrew_font', e.target.value as HebrewFont)}>
                {HEBREW_FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </Field>
          </div>
        </div>
      </Card>

      {/* HERO */}
      <Card className="grid gap-4">
        <h2 className="text-xl font-bold">Первый экран (Hero)</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Слоган" hint="Над кнопкой. Брендбук: «Modest words. Spectacular footage.» — не повторяйте текст кнопки"><input className="input input-sm" {...text('hero_title')} /></Field>
          <Field label="Подзаголовок"><input className="input input-sm" {...text('hero_subtitle')} /></Field>
          <Field label="Текст кнопки"><input className="input input-sm" {...text('hero_cta_label')} /></Field>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <MediaInput
            label="Фоновое видео (mp4 / webm)"
            value={s.hero_video_url}
            folder="hero"
            accept="video/mp4,video/webm"
            hint="Нужен прямой файл: YouTube/Vimeo не проигрываются фоном. Рекомендуется короткий лёгкий ролик без звука."
            onChange={(url) => set('hero_video_url', url)}
          />
          <MediaInput label="Постер (кадр до загрузки видео)" kind="image" value={s.hero_poster_url} folder="hero" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(url) => set('hero_poster_url', url)} />
        </div>
        {(heroVideo.kind === 'youtube' || heroVideo.kind === 'vimeo') && (
          <Notice tone="error">Для фона указана ссылка {heroVideo.kind}. Фоном работает только прямой видеофайл — загрузите mp4/webm.</Notice>
        )}
      </Card>

      {/* SHOWREEL / ONE TAKE */}
      <Card className="grid gap-4">
        <h2 className="text-xl font-bold">Шоурил и блок «One take»</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <MediaInput label="Шоурил (файл или YouTube/Vimeo)" value={s.showreel_url} folder="showreel" accept="video/mp4,video/webm,video/quicktime" onChange={(url) => set('showreel_url', url)} />
          <MediaInput label="Постер шоурила" kind="image" value={s.showreel_poster_url} folder="showreel" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(url) => set('showreel_poster_url', url)} />
          <Field label="Заголовок One take"><input className="input input-sm" {...text('onetake_title')} /></Field>
          <Field label="Текст One take"><input className="input input-sm" {...text('onetake_text')} /></Field>
        </div>
      </Card>

      {/* CONTACTS */}
      <Card className="grid gap-4">
        <h2 className="text-xl font-bold">Контакты</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="WhatsApp" hint="Номер в международном формате или ссылка wa.me"><input className="input input-sm" {...text('contact_whatsapp')} /></Field>
          <Field label="Телефон"><input className="input input-sm" {...text('contact_phone')} /></Field>
          <Field label="Email"><input className="input input-sm" {...text('contact_email')} /></Field>
          <Field label="Instagram" hint="@handle или ссылка"><input className="input input-sm" {...text('contact_instagram')} /></Field>
          <Field label="Город"><input className="input input-sm" {...text('city')} /></Field>
        </div>
      </Card>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line-2 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1280px] items-center justify-end gap-4 px-6 py-3">
          {err && <span className="text-sm text-signal">{err}</span>}
          {ok && <span className="text-sm text-ink-2">Сохранено. Сайт обновится при следующей загрузке.</span>}
          <button className="btn btn-dark btn-sm" onClick={() => void save()} disabled={saving}>{saving ? 'Сохранение…' : 'Сохранить настройки'}</button>
        </div>
      </div>
    </div>
  );
}
