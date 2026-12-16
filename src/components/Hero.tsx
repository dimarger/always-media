import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LusionButton, SplitText } from '../motion/TextMotion';
import { useTransitionNavigate } from '../motion/PageTransition';
import { gsap } from '../motion/gsap';
import { isMotionDisabled, MOTION_SKIP_EVENT } from '../motion/useInViewOnce';
import { COPY } from '../lib/content';
import { filledUrl, parseVideo, scrollToId } from '../lib/media';
import AmMark from './AmMark';
import type { SiteSettings } from '../lib/types';

const sameText = (a: string, b: string) => {
  const n = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  return n(a) === n(b);
};

// Bundled aerial bumper (public/hero-fpv.mp4). Can be overridden per-site with
// `hero_video_url` in /admin when it points to a direct video file.
const DEFAULT_VIDEO = `${import.meta.env.BASE_URL}hero-fpv.mp4`;
const DEFAULT_POSTER = `${import.meta.env.BASE_URL}hero-fpv-poster.jpg`;

/**
 * Cinematic hero — a silent film bumper:
 *   1. Title card: the slogan set in Instrument Serif italic, words rising out
 *      of masks over a dimmed frame (header and UI are hidden — nothing else).
 *   2. The card lifts away, the frame brightens and the aerial footage takes
 *      over: misty forest → canyon river → coastal cliffs → canyon.
 *   3. Minimal UI fades in: one CTA + "Scroll to explore".
 * Reduced motion / Skip → static poster frame, no sequence, no autoplay.
 */
export default function Hero({ settings }: { settings: SiteSettings; loading?: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const ruleRef = useRef<HTMLSpanElement>(null);
  const uiRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const { siteReady } = useTransitionNavigate();
  const [staticMode, setStaticMode] = useState<boolean>(() => isMotionDisabled());

  const title = settings.hero_title?.trim();
  const slogan = !title || sameText(title, settings.hero_cta_label) ? COPY.slogan : title;

  const configured = parseVideo(settings.hero_video_url);
  const src = (configured.kind === 'file' ? configured.src : undefined) ?? DEFAULT_VIDEO;
  const poster = filledUrl(settings.hero_poster_url) ?? DEFAULT_POSTER;

  // Skip intro → drop the sequence immediately and show the static frame.
  useEffect(() => {
    const onSkip = () => setStaticMode(true);
    window.addEventListener(MOTION_SKIP_EVENT, onSkip);
    return () => window.removeEventListener(MOTION_SKIP_EVENT, onSkip);
  }, []);

  // While the title card is on screen the site header stays out of the frame.
  useEffect(() => {
    if (staticMode) return;
    const html = document.documentElement;
    html.classList.add('am-card-on');
    return () => html.classList.remove('am-card-on');
  }, [staticMode]);

  // Footage plays only while the hero is on screen and the tab is visible.
  useEffect(() => {
    const video = videoRef.current;
    const section = sectionRef.current;
    if (!video || !section || staticMode) return;

    let inView = true;
    const sync = () => {
      if (!siteReady || document.hidden || !inView) {
        video.pause();
      } else {
        video.play().catch(() => undefined);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries.some((e) => e.isIntersecting);
        sync();
      },
      { rootMargin: '80px 0px' },
    );
    io.observe(section);
    document.addEventListener('visibilitychange', sync);
    sync();

    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      video.pause();
    };
  }, [siteReady, staticMode, src]);

  // Title card choreography: words (SplitText) → rule → card lifts → footage lights up → UI in.
  useEffect(() => {
    if (staticMode) return;
    const card = cardRef.current;
    const rule = ruleRef.current;
    const ui = uiRef.current;
    const bar = barRef.current;
    const dim = dimRef.current;
    const ring = ringRef.current;
    if (!card || !ui || !bar || !rule || !dim || !ring) return;

    gsap.set(ui, { autoAlpha: 0, y: 30 });
    gsap.set(bar, { autoAlpha: 0 });
    gsap.set(rule, { scaleX: 0 });
    gsap.set(ring, { autoAlpha: 0, scale: 0.86 });

    if (!siteReady) return;

    const html = document.documentElement;
    const tl = gsap.timeline({ defaults: { ease: 'amOut' } });
    tl.to(rule, { scaleX: 1, duration: 1.4, ease: 'amInOut' }, 0.85)
      .to(card, { yPercent: -18, opacity: 0, duration: 0.95, ease: 'amInOut' }, 3.05)
      .set(card, { visibility: 'hidden' })
      .add(() => html.classList.remove('am-card-on'), 3.05)
      .to(dim, { opacity: 0.24, duration: 1.7, ease: 'power2.out' }, 2.9)
      .to(ring, { autoAlpha: 1, scale: 1, duration: 1.4 }, 3.15)
      .to(ui, { autoAlpha: 1, y: 0, duration: 1.1 }, 3.2)
      .to(bar, { autoAlpha: 1, duration: 1.0 }, 3.45);

    return () => {
      tl.kill();
      html.classList.remove('am-card-on');
      gsap.set([ui, bar, rule, dim, ring], { clearProps: 'opacity,visibility,transform' });
    };
  }, [siteReady, staticMode]);

  // Scrubbed depth on scroll: footage drifts slower than the page, UI lifts away.
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section || staticMode) return;
    const ctx = gsap.context(() => {
      const trigger = { trigger: section, start: 'top top', end: 'bottom top', scrub: 0.6 };
      if (mediaRef.current) {
        gsap.fromTo(mediaRef.current, { yPercent: -3 }, { yPercent: 3, ease: 'none', scrollTrigger: { ...trigger } });
      }
      if (uiRef.current) {
        gsap.to(uiRef.current, { y: -70, ease: 'none', scrollTrigger: { ...trigger } });
      }
      if (ringRef.current) {
        gsap.to(ringRef.current, { y: -110, ease: 'none', scrollTrigger: { ...trigger } });
      }
    }, section);
    return () => ctx.revert();
  }, [staticMode]);

  return (
    <section
      id="top"
      ref={sectionRef}
      className={`am-hero relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-dark text-white ${staticMode ? 'is-static' : ''}`}
    >
      {/* Footage layer */}
      <div className="absolute inset-0" aria-hidden="true">
        <div ref={mediaRef} className="am-hero-media absolute inset-[-5%] will-change-transform">
          {staticMode ? (
            <img src={poster} alt="" className="h-full w-full object-cover" />
          ) : (
            <video
              key={src}
              ref={videoRef}
              className="h-full w-full object-cover"
              src={src}
              poster={poster}
              muted
              loop
              playsInline
              preload="auto"
              tabIndex={-1}
            />
          )}
        </div>
        <div ref={dimRef} className="am-hero-dim" />
        <div className="am-hero-vignette" />
        <div className="am-hero-grain" />

        {/* Rotating brand ring over the footage */}
        <div ref={ringRef} className="am-hero-ring">
          <svg className="am-hero-ring-spin" viewBox="0 0 320 320" aria-hidden="true" focusable="false">
            <defs>
              <path id="am-ring-path" d="M160,160 m-124,0 a124,124 0 1,1 248,0 a124,124 0 1,1 -248,0" />
            </defs>
            <text className="am-hero-ring-text">
              <textPath href="#am-ring-path" startOffset="0">{COPY.heroRing}</textPath>
            </text>
          </svg>
          <span className="am-hero-ring-dash" aria-hidden="true" />
          <span className="am-hero-ring-core">
            <AmMark size="clamp(26px, 3.6vw, 44px)" tone="light" motion="none" />
          </span>
        </div>
      </div>

      {/* Title card */}
      <div ref={cardRef} className="am-hero-card">
        <h1 className="am-hero-serif">
          <SplitText text={slogan} mode="words" active={siteReady && !staticMode} delay={140} step={120} />
        </h1>
        <span ref={ruleRef} className="am-hero-rule" aria-hidden="true" />
      </div>

      {/* Minimal persistent UI */}
      <div className="relative z-10 mx-auto flex w-full max-w-wrap flex-1 flex-col justify-end px-[22px] pb-6 pt-[92px]">
        <div ref={uiRef} className="will-change-transform">
          <h2 className="am-hero-freedom">
            {staticMode ? (
              COPY.freedom
            ) : (
              <SplitText text={COPY.freedom} mode="words" active={siteReady} delay={3250} step={95} />
            )}
          </h2>
          <LusionButton type="button" variant="light" onClick={() => scrollToId('booking')}>
            {settings.hero_cta_label}
          </LusionButton>
        </div>

        <div
          ref={barRef}
          className="mt-9 flex items-center justify-between font-mono-brand text-[11px] uppercase tracking-[.16em] text-white/50"
        >
          <span className="transition-transform duration-500 ease-brand hover:rotate-90">+</span>
          <span className="hidden transition-transform duration-500 ease-brand hover:rotate-90 sm:inline">+</span>
          <button
            type="button"
            onClick={() => scrollToId('work')}
            className="l-roll-host text-white/75 transition-colors hover:text-signal"
          >
            <span className="l-roll">
              <span className="l-roll-top">Scroll to explore</span>
              <span className="l-roll-bot" aria-hidden="true">Scroll to explore</span>
            </span>
          </button>
          <span className="hidden transition-transform duration-500 ease-brand hover:rotate-90 sm:inline">+</span>
          <span className="transition-transform duration-500 ease-brand hover:rotate-90">+</span>
        </div>
      </div>
    </section>
  );
}
