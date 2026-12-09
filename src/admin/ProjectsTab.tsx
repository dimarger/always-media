import { useCallback, useEffect, useState } from 'react';
import VideoPlayer from '../components/VideoPlayer';
import { errorMessage, requireSupabase } from '../lib/supabase';
import { PLACEHOLDER } from '../lib/content';
import type { Project } from '../lib/types';
import MediaInput from './MediaInput';
import { Card, Field, Notice, Toggle } from './ui';

type Draft = Omit<Project, 'id'> & { id?: string };

const EMPTY: Draft = {
  title: PLACEHOLDER,
  client: '',
  category: '',
  description: '',
  video_source: 'link',
  video_url: '',
  poster_url: '',
  is_published: false,
  sort_order: 0,
};

export default function ProjectsTab() {
  const [items, setItems] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await requireSupabase().from('projects').select('*').order('sort_order', { ascending: true });
    if (error) setErr(error.message);
    else {
      setErr(null);
      setItems((data ?? []) as Project[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startNew() {
    const max = items.reduce((m, p) => Math.max(m, p.sort_order), 0);
    setDraft({ ...EMPTY, sort_order: max + 10 });
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    try {
      const sb = requireSupabase();
      const { id, created_at: _c, updated_at: _u, ...payload } = draft;
      void _c;
      void _u;
      const res = id ? await sb.from('projects').update(payload).eq('id', id) : await sb.from('projects').insert(payload);
      if (res.error) throw res.error;
      setDraft(null);
      await load();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function patch(id: string, values: Partial<Project>) {
    const { error } = await requireSupabase().from('projects').update(values).eq('id', id);
    if (error) setErr(error.message);
    else setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...values } : x)));
  }

  async function move(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    const a = items[index];
    const b = items[j];
    // если порядок совпадает — разводим
    const aOrder = b.sort_order === a.sort_order ? a.sort_order + dir : b.sort_order;
    const bOrder = a.sort_order;
    const sb = requireSupabase();
    const [r1, r2] = await Promise.all([
      sb.from('projects').update({ sort_order: aOrder }).eq('id', a.id),
      sb.from('projects').update({ sort_order: bOrder }).eq('id', b.id),
    ]);
    if (r1.error || r2.error) setErr((r1.error ?? r2.error)?.message ?? 'Ошибка');
    await load();
  }

  async function remove(p: Project) {
    if (!window.confirm(`Удалить «${p.title}»?`)) return;
    const sb = requireSupabase();
    const { error } = await sb.from('projects').delete().eq('id', p.id);
    if (error) {
      setErr(error.message);
      return;
    }
    // Удаляем файлы из Storage, если они были загружены туда
    const paths = [p.video_url, p.poster_url]
      .map((u) => u.split('/storage/v1/object/public/media/')[1])
      .filter((x): x is string => Boolean(x));
    if (paths.length) await sb.storage.from('media').remove(paths.map(decodeURIComponent));
    await load();
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-[-.03em]">Портфолио</h1>
        <button className="btn btn-dark btn-sm" onClick={startNew}>+ Добавить ролик</button>
      </div>
      <Notice>
        Раздел сайта «Departures». Видео: загрузите файл в Storage (mp4/webm) или вставьте ссылку YouTube / Vimeo / прямой mp4. В порядке отображения — сверху вниз.
      </Notice>
      {err && <Notice tone="error">{err}</Notice>}
      {loading && <p className="text-ink-3">Загрузка…</p>}

      {draft && (
        <Card className="grid gap-4 border-graphite">
          <h2 className="text-xl font-bold">{draft.id ? 'Редактирование' : 'Новый ролик'}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Название"><input className="input input-sm" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
            <Field label="Клиент" hint="Брендбук: «Named clients over adjectives»"><input className="input input-sm" value={draft.client} onChange={(e) => setDraft({ ...draft, client: e.target.value })} /></Field>
            <Field label="Категория"><input className="input input-sm" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} /></Field>
            <Field label="Порядок (меньше — выше)"><input className="input input-sm" type="number" value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) || 0 })} /></Field>
          </div>
          <Field label="Описание"><textarea className="input input-sm" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
          <div className="grid gap-4 md:grid-cols-2">
            <MediaInput
              label={`Видео (${draft.video_source === 'upload' ? 'файл в Storage' : 'ссылка'})`}
              value={draft.video_url}
              folder="projects"
              accept="video/mp4,video/webm,video/quicktime"
              onChange={(url, source) => setDraft({ ...draft, video_url: url, video_source: source })}
            />
            <MediaInput
              label="Постер (обложка)"
              kind="image"
              value={draft.poster_url}
              folder="posters"
              accept="image/jpeg,image/png,image/webp,image/avif"
              hint="Для YouTube обложка подтянется автоматически"
              onChange={(url) => setDraft({ ...draft, poster_url: url })}
            />
          </div>
          {draft.video_url && <div className="max-w-xl"><VideoPlayer url={draft.video_url} poster={draft.poster_url} title={draft.title} /></div>}
          <div className="flex flex-wrap items-center gap-4">
            <Toggle checked={draft.is_published} onChange={(v) => setDraft({ ...draft, is_published: v })} label="Опубликован" />
            <div className="ml-auto flex gap-2">
              <button className="btn btn-ghost btn-sm" onClick={() => setDraft(null)}>Отмена</button>
              <button className="btn btn-dark btn-sm" onClick={() => void save()} disabled={saving}>{saving ? 'Сохранение…' : 'Сохранить'}</button>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-3">
        {items.map((p, i) => (
          <Card key={p.id} className="flex flex-wrap items-center gap-4">
            <div className="flex flex-col gap-1">
              <button className="btn btn-ghost btn-sm h-7 px-2" disabled={i === 0} onClick={() => void move(i, -1)} aria-label="Выше">↑</button>
              <button className="btn btn-ghost btn-sm h-7 px-2" disabled={i === items.length - 1} onClick={() => void move(i, 1)} aria-label="Ниже">↓</button>
            </div>
            <div className="bg-footage h-16 w-28 flex-none overflow-hidden rounded-lg">
              {p.poster_url && !p.poster_url.includes('[Заполнить') && <img src={p.poster_url} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <b className="block truncate">{p.title}</b>
              <span className="block truncate text-sm text-ink-3">
                {[p.client, p.category].filter(Boolean).join(' · ') || '—'} · {p.video_url ? (p.video_source === 'upload' ? 'файл' : 'ссылка') : 'нет видео'} · порядок {p.sort_order}
              </span>
            </div>
            <Toggle checked={p.is_published} onChange={(v) => void patch(p.id, { is_published: v })} label={p.is_published ? 'Опубликован' : 'Черновик'} />
            <button className="btn btn-ghost btn-sm" onClick={() => setDraft({ ...p })}>Изменить</button>
            <button className="btn btn-ghost btn-sm text-signal" onClick={() => void remove(p)}>Удалить</button>
          </Card>
        ))}
        {!loading && items.length === 0 && <Notice>Пока пусто. Нажмите «Добавить ролик».</Notice>}
      </div>
    </div>
  );
}
