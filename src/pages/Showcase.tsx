import { useEffect } from 'react';
import Header from '../components/Header';
import VideoGrid from '../components/showcase/VideoGrid';
import GradeCompare from '../components/showcase/GradeCompare';
import Fleet from '../components/showcase/Fleet';
import Compliance from '../components/showcase/Compliance';
import BookConfigurator from '../components/showcase/BookConfigurator';
import { useToast } from '../components/Toast';
import { useHebrewFont, useSiteData } from '../hooks/useSiteData';
import { scrollToId } from '../lib/media';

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
      <Header settings={settings} onCtaClick={() => scrollToId('book')} back />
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
