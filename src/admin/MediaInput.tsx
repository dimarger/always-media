import { useRef, useState } from 'react';
import { MEDIA_BUCKET, errorMessage, requireSupabase } from '../lib/supabase';
import { isPlaceholder } from '../lib/media';
import { Field } from './ui';

interface Props {
  label: string;
  value: string;
  onChange: (url: string, source: 'upload' | 'link') => void;
  folder: string;
  accept: string;
  hint?: string;
  kind?: 'video' | 'image';
}

/** Поле медиа: ссылка вручную ИЛИ загрузка файла в Storage (бакет media). */
export default function MediaInput({ label, value, onChange, folder, accept, hint, kind = 'video' }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setErr(null);
    try {
      const sb = requireSupabase();
      const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await sb.storage.from(MEDIA_BUCKET).upload(path, file, {
        cacheControl: '31536000',
        upsert: false,
        contentType: file.type || undefined,
      });
      if (error) throw error;
      const { data } = sb.storage.from(MEDIA_BUCKET).getPublicUrl(path);
      onChange(data.publicUrl, 'upload');
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const preview = !isPlaceholder(value) ? value : '';

  return (
    <Field label={label} hint={hint}>
      <div className="flex gap-2">
        <input className="input input-sm" value={value} placeholder="https://… или загрузите файл" onChange={(e) => onChange(e.target.value, 'link')} />
        <button type="button" className="btn btn-dark btn-sm h-[42px] flex-none" onClick={() => fileRef.current?.click()} disabled={busy}>
          {busy ? 'Загрузка…' : 'Загрузить'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
          }}
        />
      </div>
      {err && <span className="text-xs text-signal">Ошибка загрузки: {err}</span>}
      {preview && kind === 'image' && <img src={preview} alt="" className="mt-2 h-20 w-auto rounded-lg border border-line-2 object-cover" />}
    </Field>
  );
}
