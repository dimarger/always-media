import { useEffect, useState } from 'react';
import BrandLogo from './BrandLogo';
import { COPY } from '../lib/content';
import { scrollToId } from '../lib/media';
import type { SiteSettings } from '../lib/types';

const LINKS: { id: string; label: string }[] = [
  { id: 'work', label: 'Departures' },
  { id: 'plans', label: 'Flight plan' },
  { id: 'booking', label: 'Boarding pass' },
];

export default function Header({ settings }: { settings: SiteSettings }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 h-[52px] border-b bg-white/70 backdrop-blur-xl backdrop-saturate-[1.8] transition-colors ${
        scrolled ? 'border-line-2' : 'border-transparent'
      }`}
    >
      <div className="mx-auto flex h-full max-w-wrap items-center justify-between px-[22px]">
        <button type="button" onClick={() => scrollToId('top')} aria-label="always.media · top">
          <BrandLogo
            id={settings.active_logo}
            variants={settings.logo_variants}
            uppercase={settings.logo_case === 'upper'}
            animation="hover"
            size={17}
          />
        </button>
        <nav className="hidden gap-8 text-sm text-ink-2 md:flex">
          {LINKS.map((l) => (
            <button key={l.id} type="button" className="hover:text-ink" onClick={() => scrollToId(l.id)}>
              {l.label}
            </button>
          ))}
        </nav>
        <button type="button" className="btn btn-dark btn-sm" onClick={() => scrollToId('booking')}>
          {COPY.ctaLabel}
        </button>
      </div>
    </header>
  );
}
