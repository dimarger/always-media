import { useLayoutEffect, useRef, useState } from 'react';
import { ExpandingReel, MediaReveal, ScrollRibbon } from '../motion/ScrollChoreography';
import { LusionButton, RollText, ScrambleText, SplitText } from '../motion/TextMotion';
import TiltCard from '../motion/TiltCard';
import { gsap } from '../motion/gsap';
import { isMotionDisabled } from '../motion/useInViewOnce';
import { useTransitionNavigate } from '../motion/PageTransition';
import Reveal from './Reveal';
import VideoPlayer from './VideoPlayer';
import Overlay from './Overlay';
import { COPY } from '../lib/content';
import { filledUrl, parseVideo, youtubeThumb } from '../lib/media';
import type { Project, SiteSettings } from '../lib/types';

/**
 * Lusion-inspired Departures section:
 * 1. Stepped display heading with scroll-drawn Signal Red ribbon behind it.
 * 2. Scroll-expanding "PLAY [>] REEL" showreel frame.
 * 3. Two-column Featured Work cards with clip-path reveal, scramble category tags,
 *    and per-character wave roll on hover.
 */
export default function Works({ settings, projects }: { settings: SiteSettings; projects: Project[] }) {
  const [active, setActive] = useState<Project | null>(null);
  const [reelOpen, setReelOpen] = useState(false);
  const { goTo } = useTransitionNavigate();
  const sectionRef = useRef<HTMLElement>(null);

  // Scrubbed image parallax inside every project card (inner layer is oversized
  // by 16% so ±7% travel never exposes an edge).
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section || isMotionDisabled()) return;
    const ctx = gsap.context(() => {
      const layers = gsap.utils.toArray<HTMLElement>('[data-parallax]', section);
      layers.forEach((layer) => {
        gsap.fromTo(
          layer,
          { yPercent: -7 },
          {
            yPercent: 7,
            ease: 'none',
            scrollTrigger: { trigger: layer.parentElement ?? layer, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        );
      });
    }, section);
    return () => ctx.revert();
  }, [projects.length]);

  const reelVideo = parseVideo(settings.showreel_url);
  const reelSrc = reelVideo.kind === 'file' ? reelVideo.src : undefined;
  const reelPoster = filledUrl(settings.showreel_poster_url) ?? youtubeThumb(reelVideo);

  return (
    <section id="work" ref={sectionRef} className="sec relative bg-light">
      {/* Bold Ideas / Studio statement with scroll-drawn Signal Red ribbon */}
      <div className="relative mx-auto max-w-wrap pb-8 pt-6">
        <ScrollRibbon />

        <div className="relative z-10">
          <p className="tag">
            <ScrambleText text={COPY.work.tag} />
          </p>
          <h2 className="mt-4 text-[clamp(44px,7.2vw,104px)] font-medium leading-[0.96] tracking-[-.045em] text-ink">
            <span className="block sm:pl-[12%]">
              <SplitText text="One Flight," mode="words" delay={40} />
            </span>
            <span className="block">
              <SplitText text="Brought to Life." mode="words" delay={180} />
            </span>
          </h2>

          <div className="mt-12 grid items-end gap-8 md:grid-cols-[1fr_1.05fr]">
            <div className="hidden md:block" aria-hidden="true" />
            <Reveal d={1}>
              <p className="text-[clamp(17px,1.5vw,21px)] leading-[1.45] text-ink-2">
                We combine precision FPV piloting, cinematography and post-production to turn spaces, venues and events into uninterrupted single-take films.
              </p>
              <div className="mt-7">
                <LusionButton type="button" variant="light" onClick={() => goTo('/showreel')}>
                  Open Showreel
                </LusionButton>
              </div>
            </Reveal>
          </div>
        </div>
      </div>

      {/* Scroll-expanding PLAY [>] REEL */}
      <ExpandingReel poster={reelPoster} videoSrc={reelSrc} onPlay={() => setReelOpen(true)} />

      {/* Featured Work / Departures 2-column Lusion grid */}
      <div className="mx-auto mt-28 max-w-wrap">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <h2 className="h2">
            <SplitText text={COPY.work.title} mode="chars" step={26} />
          </h2>
          <p className="max-w-[340px] font-mono-brand text-[11px] uppercase leading-relaxed tracking-[.1em] text-ink-2">
            <ScrambleText text="A selection of single-take FPV flights across Haifa & North Israel." duration={560} />
          </p>
        </div>

        <div className="mt-14 grid gap-x-7 gap-y-14 sm:grid-cols-2">
          {projects.map((p, i) => {
            const v = parseVideo(p.video_url);
            const thumb = filledUrl(p.poster_url) ?? youtubeThumb(v);
            const cat = p.category ? p.category.toUpperCase() : 'FPV • ONE TAKE';
            return (
              <div key={p.id} className={i % 2 === 1 ? 'sm:mt-10' : ''}>
                <TiltCard className="h-full" max={6}>
                  <button
                    type="button"
                    onClick={() => setActive(p)}
                    className="l-roll-host am-tilt-3d group block w-full text-left"
                    aria-label={`Play: ${p.title}`}
                  >
                    <MediaReveal delay={(i % 2) * 110}>
                      <div className="bg-footage relative aspect-[16/10] overflow-hidden rounded-[20px]">
                        {thumb ? (
                          <div className="am-parallax absolute inset-[-8%]" data-parallax>
                            <img
                              src={thumb}
                              alt=""
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-700 ease-brand will-change-transform group-hover:scale-[1.06]"
                            />
                          </div>
                        ) : v.kind === 'file' ? (
                          <video
                            src={v.src}
                            muted
                            playsInline
                            preload="metadata"
                            className="h-full w-full object-cover transition-transform duration-700 ease-brand will-change-transform group-hover:scale-[1.06]"
                          />
                        ) : null}
                        <span className="am-glare" aria-hidden="true" />
                        <span className="absolute bottom-4 left-4 grid h-11 w-11 place-items-center rounded-full bg-white text-graphite opacity-90 transition-all duration-500 ease-brand group-hover:scale-110 group-hover:bg-signal group-hover:text-white group-hover:opacity-100">
                          <svg viewBox="0 0 20 20" className="ml-0.5 h-4 w-4" fill="currentColor" aria-hidden="true">
                            <path d="M6 4l10 6-10 6z" />
                          </svg>
                        </span>
                      </div>
                    </MediaReveal>

                    <div className="am-tilt-depth mt-4 px-1">
                      <p className="font-mono-brand text-[11px] uppercase tracking-[.12em] text-ink-3">
                        <ScrambleText text={cat} />
                      </p>
                      <p className="mt-1.5 text-[clamp(22px,2.4vw,30px)] font-medium tracking-[-.03em] text-ink">
                        <RollText text={p.title} perChar />
                      </p>
                      {p.client && <p className="mt-0.5 text-[14px] text-ink-2">{p.client}</p>}
                    </div>
                  </button>
                </TiltCard>
              </div>
            );
          })}
        </div>
      </div>

      {reelOpen && (
        <Overlay label="Showreel" onClose={() => setReelOpen(false)}>
          <VideoPlayer url={settings.showreel_url} poster={settings.showreel_poster_url} title="Showreel" autoPlay />
          <div className="mt-5 flex items-center justify-between gap-6 text-white">
            <p className="text-[20px] font-medium">always.media · Showreel</p>
            <button type="button" className="btn btn-light btn-sm shrink-0" onClick={() => setReelOpen(false)}>
              Close
            </button>
          </div>
        </Overlay>
      )}

      {active && (
        <Overlay label={active.title} onClose={() => setActive(null)}>
          <VideoPlayer url={active.video_url} poster={active.poster_url} title={active.title} autoPlay />
          <div className="mt-5 flex items-start justify-between gap-6 text-white">
            <div>
              <p className="text-[21px] font-semibold">{active.title}</p>
              {active.client && <p className="text-white/60">{active.client}</p>}
              {active.description && <p className="mt-3 max-w-[680px] text-white/75">{active.description}</p>}
            </div>
            <button type="button" className="btn btn-light btn-sm shrink-0" onClick={() => setActive(null)}>
              Close
            </button>
          </div>
        </Overlay>
      )}
    </section>
  );
}
