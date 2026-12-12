import { useMemo, useRef, useState, type FormEvent } from 'react';
import Reveal from '../Reveal';
import { COPY } from '../../lib/content';
import { BOOK } from '../../lib/showcase';
import { errorMessage, supabase } from '../../lib/supabase';
import { flightNumber } from '../../lib/media';

const MIN_FILL_MS = 2500;

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * Interactive «Book Your Flight» Configurator (#0E1116):
 *  01 тип съёмки (мультивыбор) · 02 регион · 03 формат выдачи · 04 контакты.
 * Выбранные теги подсвечиваются signal #F43B39, резюме запроса
 * обновляется в реальном времени, отправка — единым JSON-payload в
 * таблицу leads (та же форма, что и Boarding pass) + notify-telegram.
 */
interface Props {
  toast: (m: string) => void;
}

export default function BookConfigurator({ toast }: Props) {
  const [types, setTypes] = useState<string[]>([]);
  const [region, setRegion] = useState('');
  const [format, setFormat] = useState('');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [date, setDate] = useState('');
  const [comment, setComment] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const mountedAt = useRef(Date.now());

  const toggleType = (t: string) =>
    setTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  // Резюме запроса — обновляется в реальном времени
  const rows = useMemo(
    () => [
      { k: 'Shoot type', v: types.join(', ') },
      { k: 'Region', v: region },
      { k: 'Format', v: format },
      { k: 'Date', v: date },
      { k: 'Name', v: name },
      { k: 'Contact', v: contact },
    ],
    [types, region, format, date, name, contact],
  );

  const chip = (on: boolean) =>
    `min-h-[44px] rounded-pill border px-5 py-2 text-left text-[15px] transition-colors duration-300 ease-brand ${
      on ? 'border-signal bg-signal text-white' : 'border-white/20 text-white/70 hover:border-white/50 hover:text-white'
    }`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    // Honeypot: боты заполняют скрытое поле — отвечаем успехом без записи
    if (honeypot.trim() !== '' || Date.now() - mountedAt.current < MIN_FILL_MS) {
      const fake = flightNumber(name + contact);
      setDone(fake);
      toast(`${COPY.boarded}: ${fake}`);
      return;
    }
    if (!name.trim() || contact.trim().length < 3) {
      setError('Please add your name and a WhatsApp number or email.');
      return;
    }
    if (!supabase) {
      setError('Form is not connected yet (Supabase keys are missing).');
      return;
    }

    // Единый JSON-payload запроса → таблица leads
    const message = [
      `Shoot type: ${types.join(', ') || '—'}`,
      `Region: ${region || '—'}`,
      `Format: ${format || '—'}`,
      `Date: ${date || '—'}`,
      comment.trim() ? `Comment: ${comment.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const payload = {
      id: uuid(),
      name: name.trim().slice(0, 120),
      contact: contact.trim().slice(0, 160),
      city: region.trim().slice(0, 120) || null,
      plan: format || null,
      message: message.slice(0, 2000),
      source: 'showcase',
      user_agent: navigator.userAgent.slice(0, 400),
    };

    setSending(true);
    try {
      const { error: insertError } = await supabase.from('leads').insert(payload);
      if (insertError) throw insertError;

      // Уведомление в Telegram — не блокирует успех: заявка уже сохранена
      supabase.functions.invoke('notify-telegram', { body: { lead_id: payload.id } }).catch(() => undefined);

      const flight = flightNumber(payload.name + payload.contact);
      setDone(flight);
      toast(`${COPY.boarded}: ${flight}`);
      setTypes([]);
      setRegion('');
      setFormat('');
      setName('');
      setContact('');
      setDate('');
      setComment('');
    } catch (err) {
      console.error(err);
      setError('Something went wrong. Please try again or reach us on WhatsApp. ' + errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <section id="book" className="sec bg-dark text-white">
      <div className="text-center">
        <Reveal><p className="tag">{COPY.book.tag}</p></Reveal>
        <Reveal d={1}><h2 className="h2 mt-2">{COPY.book.title}</h2></Reveal>
      </div>

      {done ? (
        /* Успех: номер рейса вместо формы */
        <div className="mx-auto mt-[90px] max-w-wrap">
          <div className="grid place-items-center rounded-panel border border-white/10 bg-white/[0.04] px-8 py-20 text-center" role="status">
            <div>
              <p className="tag">{COPY.boarded}</p>
              <p className="mt-3 text-[clamp(40px,6vw,64px)] font-bold tracking-[-.04em]">{done}</p>
              <button type="button" className="btn btn-light mt-8" onClick={() => setDone(null)}>
                Send another request
              </button>
            </div>
          </div>
        </div>
      ) : (
        <form className="relative mx-auto mt-[90px] grid max-w-wrap gap-[14px] lg:grid-cols-[1.05fr_.95fr]" onSubmit={submit} noValidate>
          {/* Левая колонка: 4 шага */}
          <Reveal>
            <div className="grid gap-9">
              {/* 01 — тип съёмки (мультивыбор) */}
              <div className="grid gap-3" data-admin-key="book.types">
                <p className="font-mono-brand text-[12px] uppercase tracking-[.14em] text-white/45">
                  <span className="text-signal">{BOOK.steps.types.n}</span> · {BOOK.steps.types.label}
                  <span className="text-white/30"> — {BOOK.steps.types.hint}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {BOOK.types.map((t) => {
                    const on = types.includes(t);
                    return (
                      <button key={t} type="button" aria-pressed={on} className={chip(on)} onClick={() => toggleType(t)}>
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 02 — регион */}
              <div className="grid gap-3" data-admin-key="book.regions">
                <p className="font-mono-brand text-[12px] uppercase tracking-[.14em] text-white/45">
                  <span className="text-signal">{BOOK.steps.region.n}</span> · {BOOK.steps.region.label}
                </p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={BOOK.steps.region.label}>
                  {BOOK.regions.map((r) => (
                    <button
                      key={r}
                      type="button"
                      role="radio"
                      aria-checked={region === r}
                      className={chip(region === r)}
                      onClick={() => setRegion(r)}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* 03 — формат выдачи */}
              <div className="grid gap-3" data-admin-key="book.formats">
                <p className="font-mono-brand text-[12px] uppercase tracking-[.14em] text-white/45">
                  <span className="text-signal">{BOOK.steps.format.n}</span> · {BOOK.steps.format.label}
                </p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={BOOK.steps.format.label}>
                  {BOOK.formats.map((f) => (
                    <button
                      key={f}
                      type="button"
                      role="radio"
                      aria-checked={format === f}
                      className={chip(format === f)}
                      onClick={() => setFormat(f)}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {/* 04 — контакты */}
              <div className="grid gap-3" data-admin-key="book.contacts">
                <p className="font-mono-brand text-[12px] uppercase tracking-[.14em] text-white/45">
                  <span className="text-signal">{BOOK.steps.contacts.n}</span> · {BOOK.steps.contacts.label}
                </p>
                <div className="grid gap-[14px] sm:grid-cols-2">
                  <input
                    className="input"
                    placeholder="Name"
                    aria-label="Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={120}
                    required
                    autoComplete="name"
                  />
                  <input
                    className="input"
                    placeholder="Telegram / WhatsApp / Phone"
                    aria-label="Telegram / WhatsApp / Phone"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    maxLength={160}
                    required
                    autoComplete="tel"
                  />
                  <input
                    className="input"
                    type="date"
                    aria-label="Approximate date"
                    aria-describedby="book-date-hint"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                  <p id="book-date-hint" className="note self-center !text-white/40">
                    Approximate shoot date
                  </p>
                  <textarea
                    className="input sm:col-span-2"
                    placeholder="Comment"
                    aria-label="Comment"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    maxLength={2000}
                    rows={3}
                  />
                </div>
              </div>
            </div>
          </Reveal>

          {/* Правая колонка: резюме запроса в реальном времени + отправка */}
          <Reveal d={1}>
            <div className="rounded-panel border border-white/10 bg-white/[0.04] p-8 sm:p-9 lg:sticky lg:top-[76px]">
              <p className="font-mono-brand text-[12px] uppercase tracking-[.14em] text-white/45" data-admin-key="book.summaryTitle">
                {BOOK.summaryTitle}
              </p>

              <dl className="mt-5">
                {rows.map((r) => (
                  <div key={r.k} className="flex items-baseline justify-between gap-5 border-t border-white/10 py-3">
                    <dt className="shrink-0 font-mono-brand text-[11px] uppercase tracking-[.1em] text-white/40">{r.k}</dt>
                    <dd className={`min-w-0 truncate text-right text-[15px] ${r.v ? 'text-white' : 'text-white/35'}`}>
                      {r.v || '—'}
                    </dd>
                  </div>
                ))}
              </dl>

              {comment.trim() && (
                <p className="mt-4 whitespace-pre-wrap border-t border-white/10 pt-4 text-[15px] leading-relaxed text-white/60">
                  {comment.trim()}
                </p>
              )}

              {error && (
                <p className="mt-5 text-[15px] text-signal" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="btn btn-signal mt-6 w-full" disabled={sending}>
                {sending ? '…' : COPY.ctaLabel}
              </button>
              <p className="note mt-4 text-center !text-white/35">{BOOK.submitNote}</p>
            </div>
          </Reveal>

          {/* honeypot: скрыто от людей, боты его заполняют */}
          <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
            <label>
              Website
              <input type="text" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
            </label>
          </div>
        </form>
      )}
    </section>
  );
}
