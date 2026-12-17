import { useState, type FormEvent } from 'react';
import SiteLogo from '../components/SiteLogo';
import { errorMessage, requireSupabase } from '../lib/supabase';
import { Notice } from './ui';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const { error } = await requireSupabase().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
    } catch (e2) {
      setErr(errorMessage(e2) === 'Invalid login credentials' ? 'Неверный email или пароль' : errorMessage(e2));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-light px-4">
      <form onSubmit={submit} className="w-full max-w-[400px] rounded-panel bg-white p-10 shadow-[0_20px_60px_rgba(14,17,22,.08)]">
        <SiteLogo mode="auto" style={{ height: '26px', width: 'auto' }} />
        <h1 className="mt-8 text-2xl font-bold tracking-[-.03em]">Вход в админ-панель</h1>
        <div className="mt-6 grid gap-3">
          <input className="input" type="email" placeholder="Email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="input" type="password" placeholder="Пароль" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {err && <Notice tone="error">{err}</Notice>}
          <button className="btn btn-dark mt-2" type="submit" disabled={busy}>
            {busy ? 'Вход…' : 'Войти'}
          </button>
        </div>
        <a href="#/" className="mt-6 block text-center text-sm text-ink-2 hover:underline">← На сайт</a>
      </form>
    </div>
  );
}
