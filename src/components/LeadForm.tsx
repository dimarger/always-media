import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import BrandLogo from './BrandLogo';
import Reveal from './Reveal';
import { LineReveal, MediaReveal } from '../motion/ScrollChoreography';
import { LusionButton, ScrambleText, SplitText } from '../motion/TextMotion';
import Turnstile, { TURNSTILE_SITE_KEY } from './Turnstile';
import { COPY } from '../lib/content';
import { barcodeWidths, flightNumber, iataCode } from '../lib/media';
import { BOOKING_MESSAGES, submitBooking } from '../lib/submitBooking';
import { errorMessage, supabase } from '../lib/supabase';
import type { Package, SiteSettings } from '../lib/types';

interface Props {
  settings: SiteSettings;
  packages: Package[];
  plan: string;
  onPlanChange: (plan: string) => void;
  toast: (m: string) => void;
}

export default function LeadForm({ settings, packages, plan, onPlanChange, toast }: Props) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [tsToken, setTsToken] = useState('');
  const [tsReset, setTsReset] = useState(0);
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

    if (!name.trim() || contact.trim().length < 3) {
      setError('Please add your name and a WhatsApp number or email.');
      return;
    }
    if (!supabase) {
      setError('Form is not connected yet (Supabase keys are missing).');
      return;
    }
    if (TURNSTILE_SITE_KEY && !tsToken) {
      setError(BOOKING_MESSAGES.turnstile);
      return;
    }

    setSending(true);
    try {
      const res = await submitBooking({
        name: name.trim().slice(0, 120),
        city: city.trim().slice(0, 120) || null,
        plan: plan || null,
        contact: contact.trim().slice(0, 160),
        message: message.trim().slice(0, 2000) || null,
        source: 'site',
        company_website: honeypot,
        form_loaded_at: mountedAt.current,
        turnstile_token: tsToken || undefined,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }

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
      if (TURNSTILE_SITE_KEY) {
        setTsToken('');
        setTsReset((n) => n + 1);
      }
    }
  }

  return (
    <section id="booking" className="sec bg-light">
      <div className="mx-auto max-w-wrap">
        <div className="flex flex-col justify-between gap-6 pb-10 md:flex-row md:items-end">
          <div>
            <p className="tag">
              <ScrambleText text={COPY.booking.tag} />
            </p>
            <h2 className="h2 mt-3">
              <SplitText text={COPY.booking.title} mode="chars" step={24} />
            </h2>
          </div>
          <p className="max-w-[340px] text-[15px] leading-relaxed text-ink-2">
            Every quote is issued as a live boarding pass.
          </p>
        </div>
        <LineReveal />

        <div className="mt-16 grid items-start gap-16 lg:grid-cols-[1.2fr_.8fr]">
          <div>
            <MediaReveal>
              <div className="grid overflow-hidden rounded-[20px] border border-line bg-white md:grid-cols-[1fr_156px]">
                <div className="grid gap-8 px-8 py-9">
                  <div className="flex items-center justify-between">
                    <BrandLogo
                      id={settings.active_logo}
                      variants={settings.logo_variants}
                      version="stop"
                      uppercase={settings.logo_case === 'upper'}
                      size={19}
                    />
                    <span className="bp-small">{COPY.pass.label}</span>
                  </div>
                  <div className="flex items-center gap-5">
                    <b className="text-[42px] font-semibold leading-none tracking-[-.04em]">{iataCode(shownCity)}</b>
                    <i className="bp-route-line" />
                    <b className="text-[42px] font-semibold leading-none tracking-[-.04em]">{COPY.pass.to}</b>
                  </div>
                  <div className="grid grid-cols-2 gap-6 border-t border-line-2 pt-7 sm:grid-cols-3">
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
                        <div className="mt-1.5 truncate text-[16px] font-semibold">{v}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-row items-center justify-between gap-5 border-t border-dashed border-line bg-[#fafbfc] px-6 py-8 md:flex-col md:items-stretch md:border-l md:border-t-0">
                  <div>
                    <small className="bp-small">{COPY.pass.flight}</small>
                    <b className="mt-1.5 block font-mono-brand text-[21px] font-semibold tracking-[-.02em]">{flight}</b>
                  </div>
                  <div className="flex h-16 items-stretch gap-[2px]" aria-hidden="true">
                    {bars.map((w, i) => (
                      <i key={i} className="bg-graphite" style={{ width: w }} />
                    ))}
                  </div>
                </div>
              </div>
            </MediaReveal>

            {boarded && (
              <p className="mt-6 text-[19px] font-semibold tracking-[-.02em]" role="status">
                {COPY.boarded}: <span className="text-signal">{boarded}</span>
              </p>
            )}
          </div>

          <Reveal d={1}>
            <form className="relative grid gap-6" onSubmit={submit} noValidate>
              <input className="input-ed" placeholder="Client name" aria-label={COPY.pass.passenger} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required autoComplete="name" />
              <input className="input-ed" placeholder="From" aria-label={COPY.pass.from} value={city} onChange={(e) => setCity(e.target.value)} maxLength={120} autoComplete="address-level2" />
              <input className="input-ed" placeholder="WhatsApp" aria-label={COPY.pass.gate} value={contact} onChange={(e) => setContact(e.target.value)} maxLength={160} required autoComplete="tel" />
              {planNames.length > 0 && (
                <div className="pt-1">
                  <span className="bp-small mb-3">{COPY.pass.plan}</span>
                  <div className="seg bg-white" role="radiogroup" aria-label={COPY.pass.plan}>
                    {planNames.map((p) => (
                      <button key={p} type="button" role="radio" aria-checked={plan === p} className={plan === p ? 'on' : ''} onClick={() => onPlanChange(p)}>
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <textarea className="input-ed" placeholder="Message" aria-label="Message" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} rows={3} />

              <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
                <label>
                  Company website
                  <input type="text" name="company_website" aria-hidden="true" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
                </label>
              </div>

              <Turnstile onToken={setTsToken} resetSignal={tsReset} theme="light" />
              {error && <p className="text-[14px] text-signal" role="alert">{error}</p>}
              <div className="pt-2">
                <LusionButton type="submit" variant="dark" disabled={sending}>
                  {sending ? 'Sending...' : COPY.ctaLabel}
                </LusionButton>
              </div>
            </form>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
