/**
 * Preload controller for future 4K drone footage assets during the initial site intro.
 * Tracks real video buffering progress (loadeddata / canplaythrough) with a safe
 * timeout fallback so slow networks never stall the site entry.
 */

export interface PreloadHandle {
  /** Current asset readiness in [0..1]; returns 1 immediately when no video URLs are queued. */
  getProgress: () => number;
  /** True once all queued videos are ready or the safety deadline has elapsed. */
  isDone: () => boolean;
  /** Abort all hidden preload elements (e.g. when user clicks Skip). */
  cancel: () => void;
}

export function startVideoPreload(urls: readonly (string | undefined | null)[], maxWaitMs = 7500): PreloadHandle {
  const clean = Array.from(
    new Set(
      urls
        .map((u) => u?.trim())
        .filter((u): u is string => typeof u === 'string' && /\.(mp4|webm|mov)(\?|$)/i.test(u)),
    ),
  );

  if (clean.length === 0 || typeof document === 'undefined') {
    return {
      getProgress: () => 1,
      isDone: () => true,
      cancel: () => undefined,
    };
  }

  const perFile = new Array<number>(clean.length).fill(0);
  const videos: HTMLVideoElement[] = [];
  let cancelled = false;
  let timedOut = false;

  const deadline = window.setTimeout(() => {
    timedOut = true;
    for (let i = 0; i < perFile.length; i++) perFile[i] = 1;
  }, maxWaitMs);

  const cleanup = () => {
    window.clearTimeout(deadline);
    for (const v of videos) {
      try {
        v.pause();
        v.removeAttribute('src');
        v.load();
      } catch {
        // ignore cleanup errors on detached media elements
      }
    }
    videos.length = 0;
  };

  clean.forEach((url, idx) => {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';

    const mark = (val: number) => {
      if (cancelled) return;
      if (val > perFile[idx]) perFile[idx] = val;
    };

    const onProgress = () => {
      if (v.duration && v.buffered.length > 0) {
        const end = v.buffered.end(v.buffered.length - 1);
        mark(Math.min(0.95, end / Math.min(v.duration, 6)));
      }
    };
    const onLoadedData = () => mark(0.85);
    const onReady = () => mark(1);
    const onError = () => mark(1); // never block the site on a failed video URL

    v.addEventListener('progress', onProgress, { passive: true });
    v.addEventListener('loadeddata', onLoadedData, { once: true });
    v.addEventListener('canplaythrough', onReady, { once: true });
    v.addEventListener('error', onError, { once: true });

    v.src = url;
    v.load();
    videos.push(v);
  });

  return {
    getProgress: () => {
      if (cancelled || timedOut) return 1;
      const sum = perFile.reduce((acc, x) => acc + x, 0);
      return sum / perFile.length;
    },
    isDone: () => cancelled || timedOut || perFile.every((x) => x >= 1),
    cancel: () => {
      cancelled = true;
      cleanup();
    },
  };
}
