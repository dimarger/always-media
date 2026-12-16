import { useEffect, useId, useRef } from 'react';
import { WINGED_LOGO_DATA, type WingedFontKey } from './wingedLogoData';
import { isMotionDisabled, MOTION_SKIP_EVENT } from '../motion/useInViewOnce';

export interface WingedLogoProps {
  /** 'hero' plays full intro (am -> always media -> wings unfurl & flap); 'ambient' starts unfolded with gentle glide */
  mode?: 'hero' | 'ambient';
  /** Brand surface tone matching tailwind.config.js (#0E1116 dark / #F6F7F9 light) */
  tone?: 'dark' | 'light';
  /** Glyph family from Round2 shortlist */
  font?: WingedFontKey;
  /** Starts intro playback once preloader curtain lifts */
  ready?: boolean;
  /** Use always.media signature signal red (#F43B39) for the central wing axis dot */
  signalDot?: boolean;
  className?: string;
}

interface FeatherSpec {
  attach: number;
  len: number;
  angleOff: number;
  bend: number;
  w0: number;
  wm: number;
  w1: number;
  op: number;
  delay: number;
}

const W = 1920;
const HERO_MARK_H = 235;
const HERO_Y = 505;
const PHRASE_W = 760;
const PHRASE_Y = 638;

const FEATHERS: readonly FeatherSpec[] = [
  { attach: 0.04, len: 0.90, angleOff: -4.2, bend: -0.05, w0: 2.5, wm: 1.9, w1: 0.22, op: 0.95, delay: 0.06 },
  { attach: 0.08, len: 0.78, angleOff: -7.5, bend: -0.07, w0: 2.2, wm: 1.6, w1: 0.20, op: 0.86, delay: 0.12 },
  { attach: 0.12, len: 0.65, angleOff: -11.0, bend: -0.09, w0: 1.9, wm: 1.35, w1: 0.18, op: 0.76, delay: 0.18 },
  { attach: 0.16, len: 0.52, angleOff: -14.5, bend: -0.10, w0: 1.65, wm: 1.1, w1: 0.16, op: 0.66, delay: 0.24 },
  { attach: 0.20, len: 0.39, angleOff: -18.0, bend: -0.10, w0: 1.4, wm: 0.9, w1: 0.15, op: 0.55, delay: 0.30 },
];

type Pt = [number, number];

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const eExpoOut = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const eQuintOut = (t: number) => 1 - Math.pow(1 - t, 5);
const eQuartIO = (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
const smooth = (t: number) => t * t * (3 - 2 * t);
const rad = (d: number) => (d * Math.PI) / 180;
const avianCycle = (phase: number) => Math.sin(phase) - 0.22 * Math.sin(2 * phase - 0.4);

function evalC(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  const u2 = u * u;
  const t2 = t * t;
  return [
    u2 * u * p0[0] + 3 * u2 * t * p1[0] + 3 * u * t2 * p2[0] + t2 * t * p3[0],
    u2 * u * p0[1] + 3 * u2 * t * p1[1] + 3 * u * t2 * p2[1] + t2 * t * p3[1],
  ];
}

function derivC(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  return [
    3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
    3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
  ];
}

function subC(p0: Pt, p1: Pt, p2: Pt, p3: Pt, u: number): [Pt, Pt, Pt, Pt] {
  const a: Pt = [lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u)];
  const b: Pt = [lerp(p1[0], p2[0], u), lerp(p1[1], p2[1], u)];
  const c: Pt = [lerp(p2[0], p3[0], u), lerp(p2[1], p3[1], u)];
  const d: Pt = [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  const e: Pt = [lerp(b[0], c[0], u), lerp(b[1], c[1], u)];
  const f: Pt = [lerp(d[0], e[0], u), lerp(d[1], e[1], u)];
  return [p0, a, d, f];
}

function taperedRibbon(
  p0: Pt,
  p1: Pt,
  p2: Pt,
  p3: Pt,
  wStart: number,
  wMid: number,
  wEnd: number,
  steps: number,
  mirror: boolean,
  mirrorAxisX: number,
): string {
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, y] = evalC(p0, p1, p2, p3, t);
    const [dx, dy] = derivC(p0, p1, p2, p3, t);
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const u = 1 - t;
    const w = u * u * wStart + 2 * u * t * wMid + t * t * wEnd;
    let lx = x + nx * w;
    const ly = y + ny * w;
    let rx = x - nx * w;
    const ry = y - ny * w;
    if (mirror) {
      lx = 2 * mirrorAxisX - lx;
      rx = 2 * mirrorAxisX - rx;
    }
    left.push(`${lx.toFixed(1)},${ly.toFixed(1)}`);
    right.push(`${rx.toFixed(1)},${ry.toFixed(1)}`);
  }
  right.reverse();
  return `M${left[0]}L${left.slice(1).join('L')}L${right.join('L')}Z`;
}

export default function WingedLogo({
  mode = 'hero',
  tone = 'dark',
  font = 'saldo',
  ready = true,
  signalDot = true,
  className = '',
}: WingedLogoProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);

  const G = WINGED_LOGO_DATA[font];
  const isDark = tone === 'dark';
  const sheenId = `wl-sheen-${uid}`;
  const maskGradId = `wl-mgrad-${uid}`;
  const maskId = `wl-mask-${uid}`;
  const bloomId = `wl-bloom-${uid}`;
  const blurId = `wl-blur-${uid}`;

  const inkFill = isDark ? `url(#${sheenId})` : '#14171C';
  const dotFill = signalDot ? '#F43B39' : inkFill;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const camEl = svg.querySelector<SVGGElement>('[data-el="cam"]');
    const amHeroEl = svg.querySelector<SVGGElement>('[data-el="amHero"]');
    const markPathEl = svg.querySelector<SVGPathElement>('[data-el="markPath"]');
    const axisDotEl = svg.querySelector<SVGCircleElement>('[data-el="axisDot"]');
    const amS1El = svg.querySelector<SVGStopElement>('[data-el="amS1"]');
    const amS2El = svg.querySelector<SVGStopElement>('[data-el="amS2"]');
    const fbStdEl = svg.querySelector<SVGFEGaussianBlurElement>('[data-el="fbStd"]');
    const sh0El = svg.querySelector<SVGStopElement>('[data-el="sh0"]');
    const sh1El = svg.querySelector<SVGStopElement>('[data-el="sh1"]');
    const sh2El = svg.querySelector<SVGStopElement>('[data-el="sh2"]');
    const letterEls = Array.from(svg.querySelectorAll<SVGPathElement>('[data-letter]'));
    const wingMainEls = Array.from(svg.querySelectorAll<SVGPathElement>('[data-wing-main]'));
    const wingGlowEls = Array.from(svg.querySelectorAll<SVGPathElement>('[data-wing-glow]'));

    const renderAt = (t: number) => {
      const mb = G.mark.bb;
      const wb = G.word.bb;
      const mh = mb[3] - mb[1];
      const mcx = (mb[0] + mb[2]) / 2;
      const mcy = (mb[1] + mb[3]) / 2;

      const dolly = mode === 'hero' ? lerp(1.04, 1.0, eQuintOut(clamp(t / 7.5))) : 1.0;
      camEl?.setAttribute(
        'transform',
        `translate(960 470) scale(${dolly.toFixed(5)}) translate(-960 -470)`,
      );

      const T_WING_START = 3.15;
      const T_FLAP_START = 4.35;
      const FLAP_PERIOD = mode === 'ambient' ? 3.6 : 2.85;
      const flapRamp = smooth(clamp((t - T_FLAP_START) / 1.4));
      const phi = (2 * Math.PI * (t - T_FLAP_START)) / FLAP_PERIOD;
      const ampScale = mode === 'ambient' ? 0.55 : 1.0;
      const lift = -4.0 * ampScale * flapRamp * avianCycle(phi - 0.85);

      // ACT 1: Monogram 'am' reveal
      const pIn = clamp((t - 0.15) / 1.35);
      const sweep = eQuintOut(pIn);
      amS1El?.setAttribute('offset', `${(sweep * 105).toFixed(2)}%`);
      amS2El?.setAttribute('offset', `${Math.min(100, sweep * 105 + 14).toFixed(2)}%`);
      const blurVal = (1 - eExpoOut(clamp((t - 0.15) / 1.25))) * 5.0;
      fbStdEl?.setAttribute('stdDeviation', blurVal > 0.05 ? blurVal.toFixed(2) : '0');

      const splitFade = 1 - smooth(clamp((t - 2.08) / 0.34));
      const heroScale = (HERO_MARK_H / mh) * lerp(0.965, 1.0, eQuintOut(pIn));
      markPathEl?.setAttribute(
        'transform',
        `translate(${W / 2} ${HERO_Y}) scale(${heroScale.toFixed(5)}) translate(${-mcx} ${-mcy})`,
      );
      amHeroEl?.setAttribute('opacity', (clamp(pIn * 4) * splitFade).toFixed(4));

      // ACT 2: 'am' splits into 'a' and 'm' -> unfolds 'always media'
      const Sw = PHRASE_W / (wb[2] - wb[0]);
      const wcx = (wb[0] + wb[2]) / 2;
      const wcy = (wb[1] + wb[3]) / 2;

      const aBB = G.letters[0].bb;
      const mBB = G.letters[6].bb;
      const heroLetterScale = HERO_MARK_H / Math.max(aBB[3] - aBB[1], mBB[3] - mBB[1]);
      const aStartW = (aBB[2] - aBB[0]) * heroLetterScale;
      const mStartW = (mBB[2] - mBB[0]) * heroLetterScale;
      const amTotalW = aStartW + mStartW - 14;
      const aStartX = W / 2 - amTotalW / 2 + aStartW / 2;
      const mStartX = W / 2 + amTotalW / 2 - mStartW / 2;

      const pSplit = eQuartIO(clamp((t - 2.12) / 1.45));
      const amAttachIn = smooth(clamp((t - 2.02) / 0.24));

      G.letters.forEach((l, k) => {
        const el = letterEls[k];
        if (!el) return;
        const bcx = (l.bb[0] + l.bb[2]) / 2;
        const bcy = (l.bb[1] + l.bb[3]) / 2;
        const fx = W / 2 + Sw * (bcx - wcx);
        const fy = PHRASE_Y + lift * 0.45 + Sw * (bcy - wcy);

        if (k === 0 || k === 6) {
          const sx = k === 0 ? aStartX : mStartX;
          const x = lerp(sx, fx, pSplit);
          const y = lerp(HERO_Y, fy, pSplit);
          const s = lerp(heroLetterScale, Sw, pSplit);
          el.setAttribute(
            'transform',
            `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${s.toFixed(5)}) translate(${-bcx} ${-bcy})`,
          );
          el.setAttribute('opacity', amAttachIn.toFixed(4));
        } else {
          const isSecond = k > 6;
          const order = isSecond ? k - 7 : k - 1;
          const tStart = (isSecond ? 2.64 : 2.56) + order * 0.082;
          const u = clamp((t - tStart) / 0.90);
          const e = eExpoOut(u);
          const dx = (1 - e) * (-22 - order * 3);
          const dy = (1 - e) * 6;
          const op = smooth(clamp(u * 1.8));
          el.setAttribute(
            'transform',
            `translate(${(fx + dx).toFixed(2)} ${(fy + dy).toFixed(2)}) scale(${Sw.toFixed(5)}) translate(${-bcx} ${-bcy})`,
          );
          el.setAttribute('opacity', op.toFixed(4));
        }
      });

      // ACT 3: Two-joint aerodynamic wings centered strictly over the gap between 'always' and 'media'
      const sRight = W / 2 + Sw * (G.letters[5].bb[2] - wcx);
      const mLeft = W / 2 + Sw * (G.letters[6].bb[0] - wcx);
      const gapX = (sRight + mLeft) / 2;
      const phraseTopY = PHRASE_Y + Sw * (wb[1] - wcy);
      const wingY = phraseTopY - 16;

      const tw = t - T_WING_START;
      const dotP = eExpoOut(clamp(tw / 0.65));
      axisDotEl?.setAttribute('cx', gapX.toFixed(2));
      axisDotEl?.setAttribute('cy', (wingY + lift).toFixed(2));
      axisDotEl?.setAttribute('r', (4.8 * dotP).toFixed(2));
      axisDotEl?.setAttribute('opacity', dotP.toFixed(4));

      const unfurl = eExpoOut(clamp(tw / 1.85));
      const baseShoulder = lerp(18, 28, unfurl);
      const flapShoulder = 10.5 * ampScale * flapRamp * avianCycle(phi);
      const shoulderDeg = baseShoulder + flapShoulder;

      const baseWrist = lerp(14, 34, unfurl);
      const flapWrist = 16.5 * ampScale * flapRamp * avianCycle(phi - 0.56);
      const wristDeg = baseWrist + flapWrist;

      const spanBreath = 1 - 0.035 * ampScale * flapRamp * Math.abs(Math.sin(phi - 0.3));
      const L1 = 195 * spanBreath;
      const L2 = 260 * spanBreath;

      const root: Pt = [gapX + 16, wingY + 2 + lift];
      const shR = rad(shoulderDeg);
      const wrR = rad(wristDeg);
      const wrist: Pt = [root[0] + L1 * Math.cos(shR), root[1] - L1 * Math.sin(shR)];
      const tip: Pt = [wrist[0] + L2 * Math.cos(wrR), wrist[1] - L2 * Math.sin(wrR)];
      const c1: Pt = [root[0] + L1 * 0.55 * Math.cos(shR + 0.08), root[1] - L1 * 0.55 * Math.sin(shR + 0.08)];
      const c2: Pt = [wrist[0] + L2 * 0.45 * Math.cos(wrR - 0.06), wrist[1] - L2 * 0.45 * Math.sin(wrR - 0.06)];

      const spineDraw = eQuintOut(clamp(tw / 1.35));
      const downVelocity = -Math.cos(phi - 0.45) * flapRamp * ampScale;
      const fanSpread = downVelocity * 3.2;

      const perSide = 1 + FEATHERS.length;
      for (let side = 0; side < 2; side++) {
        const mirror = side === 1;
        const elSpine = wingMainEls[side * perSide];
        const glSpine = wingGlowEls[side * perSide];
        if (spineDraw <= 0.002) {
          elSpine?.setAttribute('d', '');
          glSpine?.setAttribute('d', '');
        } else {
          const [sp0, sp1, sp2, sp3] = subC(root, c1, c2, tip, spineDraw);
          const d = taperedRibbon(sp0, sp1, sp2, sp3, 3.6, 2.3, 0.28, 22, mirror, gapX);
          const op = clamp(spineDraw * 2.5).toFixed(3);
          elSpine?.setAttribute('d', d);
          elSpine?.setAttribute('opacity', op);
          glSpine?.setAttribute('d', d);
          glSpine?.setAttribute('opacity', op);
        }

        FEATHERS.forEach((f, idx) => {
          const el = wingMainEls[side * perSide + 1 + idx];
          const gl = wingGlowEls[side * perSide + 1 + idx];
          const fDraw = eQuintOut(clamp((tw - f.delay) / 1.25));
          if (fDraw <= 0.002) {
            el?.setAttribute('d', '');
            gl?.setAttribute('d', '');
            return;
          }
          const p0 = evalC(root, c1, c2, tip, f.attach);
          const featherLag = 0.16 * (idx + 1);
          const fShR = rad(
            baseShoulder +
              f.angleOff * 0.65 +
              10.5 * ampScale * flapRamp * avianCycle(phi - featherLag * 0.45) -
              fanSpread * 0.25 * (idx + 1),
          );
          const fWrR = rad(
            baseWrist +
              f.angleOff +
              16.5 * ampScale * flapRamp * avianCycle(phi - 0.56 - featherLag) -
              fanSpread * 0.45 * (idx + 1),
          );
          const fL1 = L1 * f.len * lerp(0.65, 1.0, unfurl);
          const fL2 = L2 * f.len * lerp(0.65, 1.0, unfurl);
          const fWr: Pt = [p0[0] + fL1 * Math.cos(fShR), p0[1] - fL1 * Math.sin(fShR)];
          const fTip: Pt = [fWr[0] + fL2 * Math.cos(fWrR), fWr[1] - fL2 * Math.sin(fWrR)];
          const fc1: Pt = [p0[0] + fL1 * 0.55 * Math.cos(fShR + 0.06), p0[1] - fL1 * 0.55 * Math.sin(fShR + 0.06)];
          const fc2: Pt = [fWr[0] + fL2 * 0.45 * Math.cos(fWrR + f.bend), fWr[1] - fL2 * 0.45 * Math.sin(fWrR + f.bend)];

          const [fp0, fp1, fp2, fp3] = subC(p0, fc1, fc2, fTip, fDraw);
          const d = taperedRibbon(fp0, fp1, fp2, fp3, f.w0, f.wm, f.w1, 18, mirror, gapX);
          const op = (f.op * clamp(fDraw * 2.2)).toFixed(3);
          el?.setAttribute('d', d);
          el?.setAttribute('opacity', op);
          gl?.setAttribute('d', d);
          gl?.setAttribute('opacity', op);
        });
      }

      // Specular platinum sheen sweep across the logo once wings unfurl
      const shP = eQuintOut(clamp((t - 4.45) / 1.9));
      const shC = lerp(-15, 115, shP);
      sh0El?.setAttribute('offset', `${Math.max(0, shC - 16).toFixed(1)}%`);
      sh1El?.setAttribute('offset', `${clamp(shC, 0, 100).toFixed(1)}%`);
      sh2El?.setAttribute('offset', `${Math.min(100, shC + 16).toFixed(1)}%`);
    };

    if (isMotionDisabled()) {
      renderAt(6.2);
      return;
    }

    if (!ready) {
      renderAt(0);
      return;
    }

    const baseOffset = mode === 'ambient' ? 6.0 : 0;
    let raf = 0;
    let visible = true;
    let stopped = false;
    let elapsed = baseOffset;
    let lastTs = performance.now();

    const onSkip = () => {
      stopped = true;
      cancelAnimationFrame(raf);
      renderAt(6.2);
    };
    window.addEventListener(MOTION_SKIP_EVENT, onSkip);

    const tick = (now: number) => {
      if (stopped) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (visible && document.visibilityState !== 'hidden') {
        elapsed += dt;
        renderAt(elapsed);
      }
      raf = requestAnimationFrame(tick);
    };

    renderAt(elapsed);
    raf = requestAnimationFrame(tick);

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible) lastTs = performance.now();
      },
      { threshold: 0.05 },
    );
    io.observe(svg);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener(MOTION_SKIP_EVENT, onSkip);
    };
  }, [G, mode, ready]);

  const perSide = 1 + FEATHERS.length;
  const wingSlots = Array.from({ length: perSide * 2 }, (_, i) => i);

  return (
    <svg
      ref={svgRef}
      role="img"
      aria-label="always.media"
      viewBox="420 220 1080 490"
      className={`block h-auto select-none ${className}`.trim()}
      style={
        isDark
          ? { filter: 'drop-shadow(0 6px 26px rgba(14, 17, 22, 0.62))' }
          : undefined
      }
    >
      <defs>
        <linearGradient id={sheenId} gradientUnits="userSpaceOnUse" x1="420" y1="300" x2="1500" y2="700">
          <stop data-el="sh0" offset="0%" stopColor="#E6E8EC" />
          <stop data-el="sh1" offset="0%" stopColor="#FFFFFF" />
          <stop data-el="sh2" offset="18%" stopColor="#E6E8EC" />
          <stop offset="100%" stopColor="#E6E8EC" />
        </linearGradient>

        <linearGradient id={maskGradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#fff" />
          <stop data-el="amS1" offset="0%" stopColor="#fff" />
          <stop data-el="amS2" offset="12%" stopColor="#000" />
          <stop offset="100%" stopColor="#000" />
        </linearGradient>
        <mask id={maskId}>
          <rect x="0" y="0" width="1920" height="1080" fill={`url(#${maskGradId})`} />
        </mask>

        <filter id={bloomId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={blurId} x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur data-el="fbStd" stdDeviation="0" />
        </filter>
      </defs>

      <g data-el="cam">
        <g>
          <g opacity={isDark ? 0.2 : 0} filter={`url(#${bloomId})`}>
            {wingSlots.map((i) => (
              <path key={`g-${i}`} data-wing-glow={i} fill={inkFill} />
            ))}
          </g>
          <g>
            {wingSlots.map((i) => (
              <path key={`m-${i}`} data-wing-main={i} fill={inkFill} />
            ))}
          </g>
          <circle
            data-el="axisDot"
            cx="960"
            cy="560"
            r="0"
            fill={dotFill}
            style={
              signalDot
                ? { filter: 'drop-shadow(0 0 8px rgba(244, 59, 57, 0.55))' }
                : undefined
            }
          />
        </g>

        <g data-el="amHero" mask={`url(#${maskId})`} filter={`url(#${blurId})`}>
          <path data-el="markPath" d={G.mark.d} fill={inkFill} />
        </g>

        <g>
          {G.letters.map((l, idx) => (
            <path
              key={idx}
              data-letter={idx}
              d={l.d}
              fill={inkFill}
              stroke={isDark ? '#E6E8EC' : 'none'}
              strokeWidth={isDark ? 0.45 : 0}
              opacity={0}
            />
          ))}
        </g>
      </g>
    </svg>
  );
}
