import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import SiteLogo from '../components/SiteLogo';
import Login from '../admin/Login';
import LeadsTab from '../admin/LeadsTab';
import ProjectsTab from '../admin/ProjectsTab';
import PackagesTab from '../admin/PackagesTab';
import LogosTab from '../admin/LogosTab';
import SettingsTab from '../admin/SettingsTab';
import SecurityTab from '../admin/SecurityTab';
import { Notice } from '../admin/ui';
import { supabase } from '../lib/supabase';

type Tab = 'leads' | 'projects' | 'packages' | 'logos' | 'settings' | 'security';
const TABS: { id: Tab; label: string }[] = [
  { id: 'leads', label: 'Заявки' },
  { id: 'projects', label: 'Портфолио' },
  { id: 'packages', label: 'Пакеты' },
  { id: 'logos', label: 'Логотипы' },
  { id: 'settings', label: 'Настройки бренда' },
  { id: 'security', label: 'Security' },
];

export default function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>('leads');

  useEffect(() => {
    document.title = 'Админ-панель · always.media';
    if (!supabase) {
      setReady(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Проверка прав: пользователь должен быть в таблице admin_users
  useEffect(() => {
    if (!supabase || !session) {
      setIsAdmin(null);
      return;
    }
    let alive = true;
    supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (alive) setIsAdmin(!error && Boolean(data));
      });
    return () => {
      alive = false;
    };
  }, [session]);

  if (!supabase) {
    return (
      <div className="grid min-h-screen place-items-center bg-light p-6">
        <div className="max-w-lg">
          <Notice tone="error">
            Supabase не подключён. Заполните <code>VITE_SUPABASE_URL</code> и <code>VITE_SUPABASE_ANON_KEY</code> в <code>.env</code> (локально) или в
            секретах репозитория GitHub (для деплоя). Подробности в README.
          </Notice>
        </div>
      </div>
    );
  }

  if (!ready) return <div className="grid min-h-screen place-items-center text-ink-3">Загрузка…</div>;
  if (!session) return <Login />;

  const signOut = () => supabase?.auth.signOut();

  if (isAdmin === null) return <div className="grid min-h-screen place-items-center text-ink-3">Проверка доступа…</div>;
  if (!isAdmin) {
    return (
      <div className="grid min-h-screen place-items-center bg-light p-6">
        <div className="grid max-w-lg gap-4">
          <Notice tone="error">
            У пользователя <b>{session.user.email}</b> нет прав администратора. Добавьте его в таблицу <code>admin_users</code> (см. README).
          </Notice>
          <button className="btn btn-dark justify-self-start" onClick={signOut}>Выйти</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light">
      <header className="sticky top-0 z-30 border-b border-line-2 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-4">
            <a href="#/" title="Открыть сайт" aria-label="always.media · открыть сайт">
              <SiteLogo mode="auto" style={{ height: '22px', width: 'auto' }} />
            </a>
            <span className="text-sm text-ink-3">админ-панель</span>
          </div>
          <nav className="seg">
            {TABS.map((t) => (
              <button key={t.id} type="button" className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-ink-2 sm:inline">{session.user.email}</span>
            <button className="btn btn-ghost btn-sm" onClick={signOut}>Выйти</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1280px] px-6 py-8">
        {tab === 'leads' && <LeadsTab />}
        {tab === 'projects' && <ProjectsTab />}
        {tab === 'packages' && <PackagesTab />}
        {tab === 'logos' && <LogosTab />}
        {tab === 'settings' && <SettingsTab onOpenLogos={() => setTab('logos')} />}
        {tab === 'security' && <SecurityTab />}
      </main>
    </div>
  );
}
