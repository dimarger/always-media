import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AmMark from './AmMark';
import BrandLogo from './BrandLogo';
import { COPY } from '../lib/content';
import { scrollToId } from '../lib/media';
import type { SiteSettings } from '../lib/types';

export interface HeaderLink {
  /** id секции для скролла на текущей странице */
  id: string;
  label: string;
  /** если задан — вместо скролла выполняется переход на маршрут */
  to?: string;
  /** дополнительные классы (например, скрытие на планшетах) */
  className?: string;
}

/** Ссылки главной страницы. Work → /#/work, Showreel → /#/showreel. */
const HOME_LINKS: HeaderLink[] = [
  { id: 'work', label: 'Departures' },
  { id: 'plans', label: 'Flight plan' },
  { id: 'booking', label: 'Boarding pass' },
  { id: 'work', label: 'Work', to: '/work' },
  // На 768–1023px пять ссылок не помещаются рядом с логотипом и кнопкой
  { id: 'top', label: 'Showreel', to: '/showreel', className: 'hidden lg:inline-block' },
];

interface Props {
  settings: SiteSettings;
  links?: HeaderLink[];
  /** Действие кнопки «Book your flight». По умолчанию — скролл к форме. */
  onCtaClick?: () => void;
}

export default function Header({ settings, links = HOME_LINKS, onCtaClick }: Props) {
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = (l: HeaderLink) => (l.to ? navigate(l.to) : scrollToId(l.id));
  const book = onCtaClick ?? (() => scrollToId('booking'));

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 h-[52px] border-b bg-white/70 backdrop-blur-xl backdrop-saturate-[1.8] transition-colors ${
        scrolled ? 'border-line-2' : 'border-transparent'
      }`}
    >
      <div className="mx-auto flex h-full max-w-wrap items-center justify-between px-[22px]">
        <button type="button" onClick={() => scrollToId('top')} aria-label="always.media · top" className="flex items-center gap-2.5">
          <AmMark size={26} tone="dark" motion="orbit" hover />
          <BrandLogo
            id={settings.active_logo}
            variants={settings.logo_variants}
            uppercase={settings.logo_case === 'upper'}
            animation="hover"
            size={17}
          />
        </button>
        <nav className="hidden gap-8 text-sm text-ink-2 md:flex">
          {links.map((l, i) => (
            <button key={`${l.id}-${i}`} type="button" className={`hover:text-ink ${l.className ?? ''}`} onClick={() => go(l)}>
              {l.label}
            </button>
          ))}
        </nav>
        <button type="button" className="btn btn-dark btn-sm" onClick={book}>
          {COPY.ctaLabel}
        </button>
      </div>
    </header>
  );
}
