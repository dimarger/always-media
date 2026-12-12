import { useEffect } from 'react';
import Header, { type HeaderLink } from '../components/Header';
import VideoGrid from '../components/showcase/VideoGrid';
import GradeCompare from '../components/showcase/GradeCompare';
import Fleet from '../components/showcase/Fleet';
import Compliance from '../components/showcase/Compliance';
import BookConfigurator from '../components/showcase/BookConfigurator';
import { useToast } from '../components/Toast';
import { useHebrewFont, useSiteData } from '../hooks/useSiteData';
import { scrollToId } from '../lib/media';

const SHOWCASE_LINKS: HeaderLink[] = [
  { id: 'grid', label: 'Showreel' },
  { id: 'fleet', label: 'Fleet' },
  { id: 'book', label: 'Contact' },
];

/**
 * Страница /#/showreel — 5 блоков в заданном порядке цветовых зон:
 * #0E1116 (сетка рендеров) → #F6F7F9 (шторка D-Log) → #14171C (флот)
 * → #F6F7F9 (compliance) → #0E1116 (конфигurator заявки).
 * Стиль, токены и Reveal-анимации — существующие, ничего не переизобретено.
 */
export default function Showcase() {
  const { settings } = useSiteData();
  const { toast, node } = useToast();

  useHebrewFont(settings.hebrew_font);

  useEffect(() => {
    document.title = 'always.media · Showreel';
    window.scrollTo(0, 0);
  }, []);

  return (
    <>
      <Header settings={settings} links={SHOWCASE_LINKS} onCtaClick={() => scrollToId('book')} back />
      <main>
        <VideoGrid />
        <GradeCompare />
        <Fleet />
        <Compliance />
        <BookConfigurator toast={toast} />
      </main>
      {node}
    </>
  );
}
