import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import BrandLogo from './BrandLogo';
import { closeOverlays } from './Overlay';
import { LusionButton, RollText } from '../motion/TextMotion';
import { useTransitionNavigate } from '../motion/PageTransition';
import { COPY } from '../lib/content';
import { scrollToId } from '../lib/media';
import type { SiteSettings } from '../lib/types';

export interface HeaderLink {
  id: string;
  label: string;
  to?: string;
  className?: string;
}

/** All 5 core sections remain visible and accessible in the header. */
const HOME_LINKS: HeaderLink[] = [
  { id: 'work', label: 'Work', to: '/work' },
  { id: 'top', label: 'Showreel', to: '/showreel' },
  { id: 'work', label: 'Departures' },
  { id: 'plans', label: 'Flight plan' },
  { id: 'booking', label: 'Boarding pass' },
];

interface Props {
  settings: SiteSettings;
  links?: HeaderLink[];
  onCtaClick?: () => void;
  back?: boolean;
}

export default function Header({ settings, links = HOME_LINKS, onCtaClick, back = false }: Props) {
  const [scrolled, setScrolled] = useState(false);
  const { goTo } = useTransitionNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = (l: HeaderLink) => {
    closeOverlays();
    if (l.to) {
      goTo(l.to);
      return;
    }
    if (pathname === '/') {
      scrollToId(l.id);
      return;
    }
    sessionStorage.setItem('am-scroll', l.id);
    goTo('/');
  };

  const book =
    onCtaClick ??
    (() => {
      if (pathname === '/') {
        scrollToId('booking');
      } else {
        sessionStorage.setItem('am-scroll', 'booking');
        goTo('/');
      }
    });

  const goHome = () => {
    closeOverlays();
    if (pathname === '/') {
      scrollToId('top');
      return;
    }
    sessionStorage.setItem('am-scroll', 'top');
    goTo('/');
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-[75] h-[64px] border-b transition-colors duration-500 ease-brand ${
        scrolled ? 'border-line-2 bg-light/95' : 'border-transparent bg-light'
      }`}
    >
      <div className="mx-auto flex h-full max-w-wrap items-center justify-between gap-4 px-[22px]">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={goHome}
            aria-label="always.media · Home"
            title="Home"
            className="flex shrink-0 items-center text-ink"
          >
            <BrandLogo
              id={settings.active_logo}
              variants={settings.logo_variants}
              version="stop"
              uppercase={settings.logo_case === 'upper'}
              animation="hover"
              size={back ? 'clamp(14px, 3.8vw, 17px)' : 17}
            />
          </button>
          {back && (
            <>
              <span className="hidden h-4 w-px bg-line sm:block" aria-hidden="true" />
              <button
                type="button"
                onClick={goHome}
                aria-label="Back to home"
                title="Back to home"
                className="btn btn-sm btn-back l-roll-host"
              >
                <span className="arr" aria-hidden="true">←</span>
                <RollText text="Back" className="hidden sm:inline" />
              </button>
            </>
          )}
        </div>

        {/* All 5 navigation links with Lusion vertical slot-roll hover */}
        <nav className="hidden items-center gap-6 text-[13px] font-medium text-ink-2 md:flex lg:gap-8" aria-label="Primary navigation">
          {links.map((l, i) => {
            const active = l.to ? pathname === l.to : false;
            return (
              <button
                key={`${l.label}-${i}`}
                type="button"
                className={`l-roll-host transition-colors hover:text-ink ${active ? 'text-ink' : ''} ${l.className ?? ''}`}
                onClick={() => go(l)}
              >
                <RollText text={l.label} />
              </button>
            );
          })}
        </nav>

        <LusionButton type="button" variant="dark" size="sm" className="shrink-0" onClick={book}>
          {COPY.ctaLabel}
        </LusionButton>
      </div>
    </header>
  );
}
