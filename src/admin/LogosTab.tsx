import { useState } from 'react';
import SiteLogo from '../components/SiteLogo';
import { LOGOS, getLogo } from '../lib/logos';
import {
  ACCENT_MAX,
  ACCENT_MIN,
  SCALE_MAX,
  SCALE_MIN,
  resetLogoPrefs,
  setLogoPrefs,
  useLogoPrefs,
} from '../lib/logoPrefs';
import { Card, Field } from './ui';

const fmtAccent = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/**
 * Logo Switcher — новая ревизия логотипов always.media (AM / ALWAYS.MEDIA).
 * Клик по карточке мгновенно применяет вариант на всём сайте (шапка, футер,
 * кольцо hero, билет, favicon) и сохраняет выбор в localStorage.
 */
export default function LogosTab() {
  const prefs = useLogoPrefs();
  const active = getLogo(prefs.id);
  const [copied, setCopied] = useState(false);

  const headerH = (active.headerHeight * prefs.scale) / 100;
  const summary = `Вариант №${active.num} · ${active.name} · размер ${prefs.scale}% · accent ${fmtAccent(prefs.accent)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="grid gap-6 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-[-.03em]">Logo Switcher</h1>
          <p className="mt-2 max-w-[780px] text-sm leading-relaxed text-ink-3">
            Новая ревизия логотипов — только заглавные <b className="text-ink-2">AM</b> / <b className="text-ink-2">A.M</b> /{' '}
            <b className="text-ink-2">ALWAYS.MEDIA</b>. Строчная «am» и дуги снизу убраны — никаких ассоциаций с Amazon. Клик по карточке
            мгновенно применяет логотип в шапке, футере, кольце hero, посадочном талоне и favicon; выбор хранится в этом браузере
            (localStorage).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copy()}>
            {copied ? 'Скопировано ✓' : 'Скопировать выбор'}
          </button>
          <button type="button" className="btn btn-dark btn-sm" onClick={() => resetLogoPrefs()}>
            Reset to Default
          </button>
        </div>
      </div>

      {/* Активный логотип + живое превью шапки + ползунки */}
      <Card className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono-brand text-[11px] uppercase tracking-[.18em] text-ink-3">Активный логотип</div>
            <div className="mt-1 text-xl font-bold tracking-[-.02em]">
              №{active.num} · {active.name}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono-brand text-xs">
            <span className="rounded-full border border-line bg-light px-3 py-1.5">Size {prefs.scale}%</span>
            <span className="rounded-full border border-line bg-light px-3 py-1.5">Accent {fmtAccent(prefs.accent)}</span>
            {prefs.id === '01' && prefs.scale === 100 && prefs.accent === 0 && (
              <span className="rounded-full bg-graphite px-3 py-1.5 text-white">Default</span>
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-[18px] border border-white/10 bg-dark text-white" data-logo-preview="header">
          <div className="flex h-[64px] items-center justify-between gap-4 px-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <SiteLogo
                logoId={prefs.id}
                accent={prefs.accent}
                className="am-brand-logo"
                style={{ height: `${headerH.toFixed(1)}px`, width: 'auto' }}
              />
              <span className="am-brand-tag hidden sm:inline-block">One flight. No cuts.</span>
            </div>
            <div className="hidden items-center gap-5 text-[12px] text-white/55 lg:flex">
              <span>Work</span>
              <span>Showreel</span>
              <span>Departures</span>
              <span>Flight plan</span>
              <span>Boarding pass</span>
            </div>
            <span className="hidden shrink-0 items-center rounded-full bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[.12em] text-graphite sm:inline-flex">
              Book your flight
            </span>
          </div>
          <div className="border-t border-white/10 bg-white/[.03] px-4 py-2 font-mono-brand text-[10px] uppercase tracking-[.16em] text-white/40 sm:px-8">
            Превью шапки · высота логотипа {Math.round(headerH)}px · масштаб {prefs.scale}% · accent {fmtAccent(prefs.accent)}
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <Field label={`Size / Scale — ${prefs.scale}%`} hint={`Размер логотипа в шапке: ${SCALE_MIN}% – ${SCALE_MAX}% от базовой высоты варианта`}>
            <input
              type="range"
              min={SCALE_MIN}
              max={SCALE_MAX}
              step={1}
              value={prefs.scale}
              onChange={(e) => setLogoPrefs({ scale: Number(e.target.value) })}
              className="ulp-range"
              aria-label="Size / Scale"
            />
          </Field>
          <Field label={`Accent Offset — ${fmtAccent(prefs.accent)}`} hint={`Небольшой сдвиг акцентной точки/вектора: от ${ACCENT_MIN} до +${ACCENT_MAX}`}>
            <input
              type="range"
              min={ACCENT_MIN}
              max={ACCENT_MAX}
              step={1}
              value={prefs.accent}
              onChange={(e) => setLogoPrefs({ accent: Number(e.target.value) })}
              className="ulp-range"
              aria-label="Accent Offset"
            />
          </Field>
        </div>
      </Card>

      {/* Сетка вариантов */}
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">Варианты · {LOGOS.length}</h2>
          <span className="font-mono-brand text-[11px] uppercase tracking-[.14em] text-ink-3">Клик по карточке = применить мгновенно</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {LOGOS.map((logo) => {
            const isActive = prefs.id === logo.id;
            return (
              <button
                key={logo.id}
                type="button"
                onClick={() => setLogoPrefs({ id: logo.id })}
                aria-pressed={isActive}
                className={`group grid gap-3 rounded-card border-2 p-4 text-left transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite ${
                  isActive
                    ? 'border-graphite bg-white shadow-[0_12px_34px_rgba(14,17,22,.08)]'
                    : 'border-line-2 bg-white hover:-translate-y-0.5 hover:border-graphite/40'
                }`}
              >
                <div className="grid grid-cols-2 gap-2">
                  <div className="ulp-tile ulp-tile--dark">
                    <SiteLogo logoId={logo.id} accent={prefs.accent} className="ulp-preview" />
                  </div>
                  <div className="ulp-tile ulp-tile--light">
                    <SiteLogo logoId={logo.id} accent={prefs.accent} className="ulp-preview" />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-brand text-[11px] uppercase tracking-[.16em] text-ink-3">№ {logo.num}</span>
                  {isActive ? (
                    <span className="tag">Активный</span>
                  ) : (
                    <span className="font-mono-brand text-[10px] uppercase tracking-[.14em] text-ink-3 opacity-0 transition-opacity group-hover:opacity-100">
                      Применить →
                    </span>
                  )}
                </div>
                <div>
                  <div className="text-[15px] font-semibold leading-tight tracking-[-.02em]">{logo.name}</div>
                  <div className="mt-1 text-xs leading-relaxed text-ink-3">{logo.ru}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
