import { embedUrl, filledUrl, parseVideo } from '../lib/media';
import { PLACEHOLDER } from '../lib/content';

interface Props {
  url: string;
  poster?: string;
  title: string;
  autoPlay?: boolean;
  className?: string;
}

/** Плеер: прямой файл (Storage/mp4) → <video>, YouTube/Vimeo → iframe. */
export default function VideoPlayer({ url, poster, title, autoPlay = false, className = '' }: Props) {
  const v = parseVideo(url);
  const posterUrl = filledUrl(poster);
  const box = `relative aspect-video w-full overflow-hidden rounded-panel bg-dark ${className}`;

  if (v.kind === 'file') {
    return (
      <div className={box}>
        <video className="h-full w-full object-cover" src={v.src} poster={posterUrl} controls playsInline autoPlay={autoPlay} preload="metadata" title={title} />
      </div>
    );
  }
  const embed = embedUrl(v, autoPlay);
  if (embed) {
    return (
      <div className={box}>
        <iframe
          className="absolute inset-0 h-full w-full"
          src={embed}
          title={title}
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          loading="lazy"
        />
      </div>
    );
  }
  return (
    <div className={`${box} bg-footage grid place-items-center text-white`}>
      <div className="relative z-[1] text-center">
        <p className="text-lg font-semibold">{title}</p>
        <p className="mt-2 text-sm text-white/70">{PLACEHOLDER}</p>
      </div>
      <div className="absolute inset-0 bg-dark/40" />
    </div>
  );
}
