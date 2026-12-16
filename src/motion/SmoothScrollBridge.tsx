import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { initSmoothScroll, refreshScroll } from './smoothScroll';

/**
 * Mounts the global Lenis instance once and keeps ScrollTrigger in sync with
 * route changes, web-font loading and image/video layout shifts.
 * Renders nothing.
 */
export default function SmoothScroll() {
  const { pathname } = useLocation();

  useEffect(() => {
    const dispose = initSmoothScroll();
    return dispose;
  }, []);

  useEffect(() => {
    const t1 = window.setTimeout(() => refreshScroll(), 140);
    const t2 = window.setTimeout(() => refreshScroll(), 700);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [pathname]);

  useEffect(() => {
    const onLoad = () => refreshScroll();
    window.addEventListener('load', onLoad);
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) refreshScroll();
    });
    return () => {
      cancelled = true;
      window.removeEventListener('load', onLoad);
    };
  }, []);

  return null;
}
