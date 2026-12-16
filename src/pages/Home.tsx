import { useEffect, useState } from 'react';
import Header from '../components/Header';
import Hero from '../components/Hero';
import OneTake from '../components/OneTake';
import Works from '../components/Works';
import Packages from '../components/Packages';
import LeadForm from '../components/LeadForm';
import Footer from '../components/Footer';
import { useToast } from '../components/Toast';
import { useHebrewFont, useSiteData } from '../hooks/useSiteData';
import { useTransitionNavigate } from '../motion/PageTransition';
import { scrollToId } from '../lib/media';

export default function Home() {
  const { settings, projects, packages, loading, error } = useSiteData();
  const { registerPreloadVideos } = useTransitionNavigate();
  const { toast, node } = useToast();
  const [plan, setPlan] = useState('');

  useHebrewFont(settings.hebrew_font);

  // Queue future 4K footage URLs into the intro preloader automatically
  useEffect(() => {
    registerPreloadVideos([settings.hero_video_url, settings.showreel_url]);
  }, [registerPreloadVideos, settings.hero_video_url, settings.showreel_url]);

  useEffect(() => {
    document.title = 'always.media · Book your flight.';
  }, []);

  // Возврат с /#/work: кнопка «Book your flight» могла выставить цель скролла
  useEffect(() => {
    const target = sessionStorage.getItem('am-scroll');
    if (!target) return;
    sessionStorage.removeItem('am-scroll');
    const t = window.setTimeout(() => scrollToId(target), 100);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (error) console.warn('[always.media] Supabase:', error);
  }, [error]);

  const selectPlan = (name: string) => {
    setPlan(name);
    scrollToId('booking');
  };

  return (
    <>
      <Header settings={settings} />
      <main>
        <Hero settings={settings} loading={loading} />
        <Works settings={settings} projects={projects} />
        <OneTake settings={settings} />
        <Packages packages={packages} onSelect={selectPlan} />
        <LeadForm settings={settings} packages={packages} plan={plan} onPlanChange={setPlan} toast={toast} />
      </main>
      <Footer settings={settings} />
      {node}
    </>
  );
}
