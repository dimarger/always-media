import { useCallback, useEffect, useMemo, useState } from 'react';
import { errorMessage, requireSupabase } from '../lib/supabase';
import type { Lead, LeadStatus } from '../lib/types';
import { Card, Notice, formatDate } from './ui';

export const LEAD_STATUSES: { id: LeadStatus; label: string }[] = [
  { id: 'new', label: 'Новая' },
  { id: 'in_progress', label: 'В работе' },
  { id: 'done', label: 'Закрыта' },
  { id: 'spam', label: 'Спам' },
];

type Filter = LeadStatus | 'all';

export default function LeadsTab() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [plan, setPlan] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await requireSupabase().from('leads').select('*').order('created_at', { ascending: false }).limit(1000);
    if (error) setErr(error.message);
    else {
      setErr(null);
      setLeads((data ?? []) as Lead[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: leads.length, new: 0, in_progress: 0, done: 0, spam: 0 };
    leads.forEach((l) => (c[l.status] += 1));
    return c;
  }, [leads]);

  const plans = useMemo(() => Array.from(new Set(leads.map((l) => l.plan).filter((p): p is string => Boolean(p)))), [leads]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return leads.filter(
      (l) =>
        (filter === 'all' || l.status === filter) &&
        (plan === 'all' || l.plan === plan) &&
        (!needle || [l.name, l.contact, l.city, l.message, l.plan].some((v) => (v ?? '').toLowerCase().includes(needle))),
    );
  }, [leads, filter, q, plan]);

  async function setStatus(id: string, status: LeadStatus) {
    const prev = leads;
    setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, status } : l)));
    const { error } = await requireSupabase().from('leads').update({ status }).eq('id', id);
    if (error) {
      setLeads(prev);
      setErr(error.message);
    }
  }

  async function saveNote(id: string, admin_note: string) {
    const { error } = await requireSupabase().from('leads').update({ admin_note: admin_note || null }).eq('id', id);
    if (error) setErr(error.message);
    else setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, admin_note } : l)));
  }

  async function remove(id: string) {
    if (!window.confirm('Удалить заявку без возможности восстановления?')) return;
    try {
      const { error } = await requireSupabase().from('leads').delete().eq('id', id);
      if (error) throw error;
      setLeads((ls) => ls.filter((l) => l.id !== id));
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-[-.03em]">Заявки</h1>
        <button className="btn btn-ghost btn-sm" onClick={() => void load()}>Обновить</button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="seg bg-white">
          <button className={filter === 'all' ? 'on !bg-graphite !text-white' : ''} onClick={() => setFilter('all')}>Все · {counts.all}</button>
          {LEAD_STATUSES.map((s) => (
            <button key={s.id} className={filter === s.id ? 'on !bg-graphite !text-white' : ''} onClick={() => setFilter(s.id)}>
              {s.label} · {counts[s.id]}
            </button>
          ))}
        </div>
        <select className="input input-sm w-auto" value={plan} onChange={(e) => setPlan(e.target.value)} aria-label="Фильтр по пакету">
          <option value="all">Все пакеты</option>
          {plans.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <input className="input input-sm max-w-xs" placeholder="Поиск: имя, контакт, текст…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {err && <Notice tone="error">{err}</Notice>}
      {loading && <p className="text-ink-3">Загрузка…</p>}
      {!loading && visible.length === 0 && <Notice>Заявок нет.</Notice>}

      <div className="grid gap-3">
        {visible.map((l) => (
          <Card key={l.id} className={l.status === 'new' ? 'border-l-4 border-l-signal' : ''}>
            <div className="grid gap-4 md:grid-cols-[1fr_auto]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <b className="text-lg">{l.name}</b>
                  <span className="text-ink-2">{l.contact}</span>
                  {l.city && <span className="text-sm text-ink-3">· {l.city}</span>}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-4 text-sm text-ink-3">
                  <span>{formatDate(l.created_at)}</span>
                  {l.plan && <span>Пакет: <b className="text-ink-2">{l.plan}</b></span>}
                  <span>Telegram: {l.notified_at ? 'отправлено' : '—'}</span>
                </div>
                {l.message && <p className="mt-3 whitespace-pre-wrap text-[15px]">{l.message}</p>}
                <textarea
                  className="input input-sm mt-3"
                  placeholder="Заметка менеджера"
                  defaultValue={l.admin_note ?? ''}
                  onBlur={(e) => e.target.value !== (l.admin_note ?? '') && void saveNote(l.id, e.target.value)}
                />
              </div>
              <div className="flex flex-row items-start gap-2 md:flex-col md:items-end">
                <select className="input input-sm w-auto" value={l.status} onChange={(e) => void setStatus(l.id, e.target.value as LeadStatus)} aria-label="Статус">
                  {LEAD_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
                <button className="btn btn-ghost btn-sm text-signal" onClick={() => void remove(l.id)}>Удалить</button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
