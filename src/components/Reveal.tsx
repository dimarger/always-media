import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/** Плавное появление при скролле — класс .reveal из брендинг.html */
export default function Reveal({ children, d = 0, className = '' }: { children: ReactNode; d?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={`reveal ${visible ? 'in' : ''} ${className}`} style={{ '--d': d } as CSSProperties}>
      {children}
    </div>
  );
}
