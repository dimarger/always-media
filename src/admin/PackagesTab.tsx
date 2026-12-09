import { useCallback, useEffect, useState } from 'react';
import { errorMessage, requireSupabase } from '../lib/supabase';
import { PLACEHOLDER } from '../lib/content';
import type { Package } from '../lib/types';
import { Card, Field, Notice, Toggle } from './ui';

type Draft = Omit<Package, 'id'> & { id?: string };

export default function PackagesTab() {
  const [items, setItems] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [featuresText, setFeaturesText] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await requireSupabase().from('packages').select('*').order('sort_order', { ascending: true });
    if (error) setErr(error.message);
    else {
      setErr(null);
      setItems((data ?? []) as Package[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function edit(d: Draft) {
    setDraft(d);
    setFeaturesText(d.features.join('\n'));
  }

  function startNew() {
    const max = items.reduce((m, p) => Math.max(m, p.sort_order), 0);
    edit({ code: null, name: '', subtitle: 'Flight plan', description: PLACEHOLDER, features: [], price_label: PLACEHOLDER, is_published: false, sort_order: max + 10 });
  }

  async function save() {
    if (!draft) return;
    if (!draft.name.trim()) {
      setErr('Укажите название пакета');
      return;
    }
    setSaving(true);
    try {
      const sb = requireSupabase();
      const { id, created_at: _c, updated_at: _u, ...rest } = draft;
      void _c;
      void _u;
      const payload = {
        ...rest,
        code: rest.code?.trim() || null,
        features: featuresText.split('\n').map((s) => s.trim()).filter(Boolean),
      };
      const res = id ? await sb.from('packages').update(payload).eq('id', id) : await sb.from('packages').insert(payload);
      if (res.error) throw res.error;
      setDraft(null);
      await load();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function patch(id: string, values: Partial<Package>) {
    const { error } = await requireSupabase().from('packages').update(values).eq('id', id);
    if (error) setErr(error.message);
    else setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...values } : x)));
  }

  async function move(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    const a = items[index];
    const b = items[j];
    const aOrder = b.sort_order === a.sort_order ? a.sort_order + dir : b.sort_order;
    const sb = requireSupabase();
    await Promise.all([
      sb.from('packages').update({ sort_order: aOrder }).eq('id', a.id),
      sb.from('packages').update({ sort_order: a.sort_order }).eq('id', b.id),
    ]);
    await load();
  }

  async function remove(p: Package) {
    if (!window.confirm(`Удалить пакет «${p.name}»?`)) return;
    const { error } = await requireSupabase().from('packages').delete().eq('id', p.id);
    if (error) setErr(error.message);
    else await load();
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-[-.03em]">Пакеты</h1>
        <button className="btn btn-dark btn-sm" onClick={startNew}>+ Добавить пакет</button>
      </div>
      <Notice>
        Раздел сайта «Flight plan». Названия из брендбука: Film · Film + Page · Full package. Цены в брендбуке не утверждены («round 2 not approved») — впишите их в поле «Цена».
      </Notice>
      {err && <Notice tone="error">{err}</Notice>}
      {loading && <p className="text-ink-3">Загрузка…</p>}

      {draft && (
        <Card className="grid gap-4 border-graphite">
          <h2 className="text-xl font-bold">{draft.id ? 'Редактирование пакета' : 'Новый пакет'}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Название"><input className="input input-sm" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
            <Field label="Надзаголовок"><input className="input input-sm" value={draft.subtitle} onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })} /></Field>
            <Field label="Цена (текст)"><input className="input input-sm" value={draft.price_label} onChange={(e) => setDraft({ ...draft, price_label: e.target.value })} /></Field>
            <Field label="Код (необязательно)"><input className="input input-sm" value={draft.code ?? ''} onChange={(e) => setDraft({ ...draft, code: e.target.value })} /></Field>
            <Field label="Порядок"><input className="input input-sm" type="number" value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) || 0 })} /></Field>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Состав пакета" hint="Один пункт на строку"><textarea className="input input-sm min-h-[120px]" value={featuresText} onChange={(e) => setFeaturesText(e.target.value)} /></Field>
            <Field label="Описание"><textarea className="input input-sm min-h-[120px]" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Toggle checked={draft.is_published} onChange={(v) => setDraft({ ...draft, is_published: v })} label="Опубликован" />
            <div className="ml-auto flex gap-2">
              <button className="btn btn-ghost btn-sm" onClick={() => setDraft(null)}>Отмена</button>
              <button className="btn btn-dark btn-sm" onClick={() => void save()} disabled={saving}>{saving ? 'Сохранение…' : 'Сохранить'}</button>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        {items.map((p, i) => (
          <Card key={p.id} className="grid content-between gap-4">
            <div>
              <p className="tag">{p.subtitle}</p>
              <b className="mt-1 block text-xl">{p.name}</b>
              <ul className="mt-2 text-sm text-ink-2">{p.features.map((f) => <li key={f}>· {f}</li>)}</ul>
              <p className="mt-2 text-sm font-semibold">{p.price_label}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Toggle checked={p.is_published} onChange={(v) => void patch(p.id, { is_published: v })} label={p.is_published ? 'Опубликован' : 'Черновик'} />
              <span className="ml-auto" />
              <button className="btn btn-ghost btn-sm px-2" disabled={i === 0} onClick={() => void move(i, -1)} aria-label="Раньше">←</button>
              <button className="btn btn-ghost btn-sm px-2" disabled={i === items.length - 1} onClick={() => void move(i, 1)} aria-label="Позже">→</button>
            </div>
            <div className="flex gap-2">
              <button className="btn btn-ghost btn-sm" onClick={() => edit({ ...p })}>Изменить</button>
              <button className="btn btn-ghost btn-sm text-signal" onClick={() => void remove(p)}>Удалить</button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
