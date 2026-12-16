import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import AmMark from './AmMark';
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
  const { goTo, siteReady } = useTransitionNavigate();
  const { pathname } = useLocation();
  // Transparent, white-on-dark header while it floats over the hero stage;
  // snaps to the light editorial bar as soon as the page scrolls.
  const overHero = pathname === '/' && !scrolled && siteReady;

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
      className={`am-header fixed inset-x-0 top-0 z-[75] h-[64px] border-b transition-[opacity,transform,background-color,border-color,color] duration-500 ease-brand ${
        overHero
          ? 'border-white/10 bg-transparent text-white'
          : scrolled
            ? 'border-line-2 bg-light/95 text-ink'
            : 'border-transparent bg-light text-ink'
      }`}
    >
      <div className="relative flex h-full w-full items-center justify-between gap-2 px-4 sm:gap-4 sm:px-[22px] md:px-8 lg:px-12">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={goHome}
            aria-label="always.media · Home"
            title="Home"
            className="am-brand l-roll-host group flex shrink-0 items-center gap-2.5 text-current sm:gap-3"
          >
            <span className="am-brand-mark" aria-hidden="true">
              <AmMark size="clamp(24px, 5vw, 34px)" tone={overHero ? 'light' : 'dark'} motion="none" />
            </span>
            <span className="flex flex-col items-start">
              <BrandLogo
                id={settings.active_logo}
                variants={settings.logo_variants}
                version="stop"
                uppercase={settings.logo_case === 'upper'}
                animation="none"
                size={back ? 'clamp(14px, 3.8vw, 17px)' : 'clamp(15px, 4.3vw, 17px)'}
              />
              <span className="hidden sm:block">
                <RollText text={COPY.headerTag} className="am-brand-tag mt-[6px]" />
              </span>
            </span>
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
        <nav
          className={`hidden items-center gap-6 text-[13px] font-medium md:flex lg:absolute lg:left-1/2 lg:top-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2 lg:gap-9 ${
            overHero ? 'text-white/60' : 'text-ink-2'
          }`}
          aria-label="Primary navigation"
        >
          {links.map((l, i) => {
            const active = l.to ? pathname === l.to : false;
            return (
              <button
                key={`${l.label}-${i}`}
                type="button"
                className={`l-roll-host transition-colors ${
                  overHero ? 'hover:text-white' : 'hover:text-ink'
                } ${active ? (overHero ? 'text-white' : 'text-ink') : ''} ${l.className ?? ''}`}
                onClick={() => go(l)}
              >
                <RollText text={l.label} />
              </button>
            );
          })}
        </nav>

        <LusionButton type="button" variant={overHero ? 'light' : 'dark'} size="sm" className="shrink-0" onClick={book}>
          {COPY.ctaLabel}
        </LusionButton>
      </div>
    </header>
  );
}
