import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AmMark from './AmMark';
import BrandLogo from './BrandLogo';
import { closeOverlays } from './Overlay';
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
  /** Кнопка «← Back» на главную (страницы Work и Showreel). */
  back?: boolean;
}

export default function Header({ settings, links = HOME_LINKS, onCtaClick, back = false }: Props) {
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = (l: HeaderLink) => (l.to ? navigate(l.to) : scrollToId(l.id));
  const book = onCtaClick ?? (() => scrollToId('booking'));

  /** Логотип и «← Back»: закрыть модалки/плееры → на главную → плавно наверх. */
  const goHome = () => {
    closeOverlays();
    if (pathname === '/') {
      scrollToId('top');
      return;
    }
    // Home читает флаг и делает smooth-скролл к #top
    sessionStorage.setItem('am-scroll', 'top');
    navigate('/');
  };

  const logo = (
    <BrandLogo
      id={settings.active_logo}
      variants={settings.logo_variants}
      uppercase={settings.logo_case === 'upper'}
      animation="hover"
      size={17}
    />
  );

  return (
    <header
      className={`fixed inset-x-0 top-0 z-[75] h-[52px] border-b bg-white/70 backdrop-blur-xl backdrop-saturate-[1.8] transition-colors ${
        scrolled ? 'border-line-2' : 'border-transparent'
      }`}
    >
      <div className="mx-auto flex h-full max-w-wrap items-center justify-between px-[22px]">
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          <button type="button" onClick={goHome} aria-label="always.media · Home" title="Home" className="flex shrink-0 items-center gap-2.5">
            <AmMark size={26} tone="dark" motion="orbit" hover />
            {/* С «← Back» на узких экранах остаётся знак am, чтобы шапка не переполнялась */}
            {back ? <span className="hidden min-[420px]:flex">{logo}</span> : logo}
          </button>
          {back && (
            <>
              <span className="hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
              <button type="button" onClick={goHome} aria-label="Back to home" title="Back to home" className="btn btn-sm btn-back">
                <span className="arr" aria-hidden="true">←</span>
                <span className="hidden sm:inline md:hidden lg:inline">Back</span>
              </button>
            </>
          )}
        </div>
        <nav className="hidden gap-8 text-sm text-ink-2 md:flex">
          {links.map((l, i) => (
            <button key={`${l.id}-${i}`} type="button" className={`hover:text-ink ${l.className ?? ''}`} onClick={() => go(l)}>
              {l.label}
            </button>
          ))}
        </nav>
        <button type="button" className="btn btn-dark btn-sm shrink-0" onClick={book}>
          {COPY.ctaLabel}
        </button>
      </div>
    </header>
  );
}
