import { useEffect, useRef, type ReactNode } from 'react';
import { gsap } from './gsap';
import { isMotionDisabled } from './useInViewOnce';

interface Props {
  children: ReactNode;
  className?: string;
  /** Max rotation in degrees on each axis */
  max?: number;
  /** Adds a pointer-following specular glare layer */
  glare?: boolean;
}

/**
 * 3D tilt + pointer-following glare for showcase cards (fine pointers only).
 * Rotation is applied on the wrapper with `transformPerspective`; inner layers
 * lift via `translateZ` (`.am-tilt-depth`) for real parallax depth.
 */
export default function TiltCard({ children, className = '', max = 7, glare = true }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (isMotionDisabled() || !window.matchMedia('(pointer: fine)').matches) return;

    const rotX = gsap.quickTo(el, 'rotationX', { duration: 0.55, ease: 'power3.out' });
    const rotY = gsap.quickTo(el, 'rotationY', { duration: 0.55, ease: 'power3.out' });
    const zTo = gsap.quickTo(el, 'z', { duration: 0.6, ease: 'power3.out' });

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5; // -0.5 .. 0.5
      const ny = (e.clientY - r.top) / r.height - 0.5;
      rotY(nx * max * 2);
      rotX(-ny * max * 2);
      zTo(24);
      el.style.setProperty('--gx', `${((nx + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty('--gy', `${((ny + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty('--glare', '1');
    };

    const onLeave = () => {
      rotX(0);
      rotY(0);
      zTo(0);
      el.style.setProperty('--glare', '0');
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    gsap.set(el, { transformPerspective: 1100, transformStyle: 'preserve-3d' });

    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      gsap.killTweensOf(el);
      gsap.set(el, { clearProps: 'transform,transformPerspective,transformStyle' });
    };
  }, [max]);

  return (
    <div ref={ref} className={`am-tilt ${glare ? 'am-tilt--glare' : ''} ${className}`.trim()}>
      {children}
    </div>
  );
}
