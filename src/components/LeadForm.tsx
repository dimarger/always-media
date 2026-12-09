import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import BrandLogo from './BrandLogo';
import Reveal from './Reveal';
import { COPY } from '../lib/content';
import { barcodeWidths, flightNumber, iataCode } from '../lib/media';
import { errorMessage, supabase } from '../lib/supabase';
import type { Package, SiteSettings } from '../lib/types';

/**
 * «Every quote is a boarding pass.» — форма заявки, повторяющая посадочный
 * талон из брендинг.html. Защита: honeypot-поле + минимальное время заполнения.
 * Заявка пишется в leads, затем вызывается Edge Function notify-telegram.
 */
interface Props {
  settings: SiteSettings;
  packages: Package[];
  plan: string;
  onPlanChange: (plan: string) => void;
  toast: (m: string) => void;
}

const MIN_FILL_MS = 2500;

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export default function LeadForm({ settings, packages, plan, onPlanChange, toast }: Props) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [boarded, setBoarded] = useState<string | null>(null);
  const mountedAt = useRef(Date.now());

  const planNames = packages.map((p) => p.name);
  const firstPlan = planNames[0];
  useEffect(() => {
    if (!plan && firstPlan) onPlanChange(firstPlan);
  }, [plan, firstPlan, onPlanChange]);

  const shownName = name.trim() || 'Your client';
  const shownCity = city.trim() || settings.city || 'Haifa';
  const seed = shownName + shownCity;
  const flight = useMemo(() => flightNumber(seed), [seed]);
  const bars = useMemo(() => barcodeWidths(seed), [seed]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    // Honeypot / слишком быстрое заполнение: делаем вид, что всё прошло успешно
    if (honeypot.trim() !== '' || Date.now() - mountedAt.current < MIN_FILL_MS) {
      setBoarded(flight);
      toast(`${COPY.boarded}: ${flight}`);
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

    setSending(true);
    const id = uuid();
    try {
      // id генерируется на клиенте: анонимам запрещено читать leads, поэтому без .select()
      const { error: insertError } = await supabase.from('leads').insert({
        id,
        name: name.trim().slice(0, 120),
        city: city.trim().slice(0, 120) || null,
        plan: plan || null,
        contact: contact.trim().slice(0, 160),
        message: message.trim().slice(0, 2000) || null,
        source: 'site',
        user_agent: navigator.userAgent.slice(0, 400),
      });
      if (insertError) throw insertError;

      // Уведомление в Telegram — не блокирует успех: заявка уже сохранена
      supabase.functions.invoke('notify-telegram', { body: { lead_id: id } }).catch(() => undefined);

      setBoarded(flight);
      toast(`${COPY.boarded}: ${flight}`);
      setName('');
      setCity('');
      setContact('');
      setMessage('');
    } catch (err) {
      console.error(err);
      setError('Something went wrong. Please try again or reach us on WhatsApp. ' + errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <section id="booking" className="sec alt">
      <div className="text-center">
        <Reveal><p className="tag">{COPY.booking.tag}</p></Reveal>
        <Reveal d={1}><h2 className="h2 mt-2">{COPY.booking.title}</h2></Reveal>
      </div>

      <div className="mx-auto mt-[90px] grid max-w-wrap items-center gap-16 lg:grid-cols-[1.25fr_.75fr]">
        {/* Посадочный талон (превью) */}
        <Reveal>
          <div className="grid overflow-hidden rounded-card bg-white shadow-[0_30px_80px_rgba(14,17,22,.12)] md:grid-cols-[1fr_150px]">
            <div className="grid gap-7 px-[34px] py-8">
              <div className="flex items-center justify-between">
                <BrandLogo id={settings.active_logo} variants={settings.logo_variants} uppercase={settings.logo_case === 'upper'} size={20} />
                <span className="bp-small">{COPY.pass.label}</span>
              </div>
              <div className="flex items-center gap-5">
                <b className="text-[44px] font-bold leading-none tracking-[-.04em]">{iataCode(shownCity)}</b>
                <i className="bp-route-line" />
                <b className="text-[44px] font-bold leading-none tracking-[-.04em]">{COPY.pass.to}</b>
              </div>
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
                {[
                  [COPY.pass.passenger, shownName],
                  [COPY.pass.plan, plan || '—'],
                  [COPY.pass.gate, 'WhatsApp'],
                  [COPY.pass.from, shownCity],
                  [COPY.pass.boarding, COPY.pass.boardingValue],
                  [COPY.pass.seat, COPY.pass.seatValue],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <small className="bp-small">{k}</small>
                    <div className="mt-1 truncate text-[17px] font-semibold">{v}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-row items-center justify-between gap-5 border-t-2 border-dashed border-line px-[22px] py-8 md:flex-col md:items-stretch md:border-l-2 md:border-t-0">
              <div>
                <small className="bp-small">{COPY.pass.flight}</small>
                <b className="mt-1 block text-[22px] tracking-[-.02em]">{flight}</b>
              </div>
              <div className="flex h-16 items-stretch gap-[2px]" aria-hidden="true">
                {bars.map((w, i) => (
                  <i key={i} className="bg-graphite" style={{ width: w }} />
                ))}
              </div>
            </div>
          </div>
          {boarded && (
            <p className="mt-6 text-center text-[21px] font-semibold tracking-[-.025em]" role="status">
              {COPY.boarded}: {boarded}
            </p>
          )}
        </Reveal>

        {/* Форма */}
        <Reveal d={2}>
          <form className="relative grid gap-[14px]" onSubmit={submit} noValidate>
            <input className="input" placeholder="Client name" aria-label={COPY.pass.passenger} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required autoComplete="name" />
            <input className="input" placeholder="From" aria-label={COPY.pass.from} value={city} onChange={(e) => setCity(e.target.value)} maxLength={120} autoComplete="address-level2" />
            <input className="input" placeholder="WhatsApp" aria-label={COPY.pass.gate} value={contact} onChange={(e) => setContact(e.target.value)} maxLength={160} required autoComplete="tel" />
            {planNames.length > 0 && (
              <div className="seg bg-white" role="radiogroup" aria-label={COPY.pass.plan}>
                {planNames.map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={plan === p} className={plan === p ? 'on !bg-graphite !text-white' : ''} onClick={() => onPlanChange(p)}>
                    {p}
                  </button>
                ))}
              </div>
            )}
            <textarea className="input" placeholder="Message" aria-label="Message" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} rows={3} />

            {/* honeypot: скрыто от людей, боты его заполняют */}
            <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
              <label>
                Website
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
              </label>
            </div>

            {error && <p className="text-[15px] text-signal" role="alert">{error}</p>}
            <button type="submit" className="btn btn-dark mt-[14px] justify-self-start" disabled={sending}>
              {sending ? '…' : COPY.ctaLabel}
            </button>
          </form>
        </Reveal>
      </div>
    </section>
  );
}
