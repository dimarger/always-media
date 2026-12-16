import type { CSSProperties, ReactNode } from 'react';
import { useInViewOnce } from '../motion/useInViewOnce';

/** Плавное появление при скролле — класс .reveal из брендинг.html */
export default function Reveal({ children, d = 0, className = '' }: { children: ReactNode; d?: number; className?: string }) {
  const { ref, inView } = useInViewOnce<HTMLDivElement>(0.12);

  return (
    <div ref={ref} className={`reveal ${inView ? 'in' : ''} ${className}`} style={{ '--d': d } as CSSProperties}>
      {children}
    </div>
  );
}
