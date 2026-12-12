import AmMark from './AmMark';
import BrandLogo from './BrandLogo';
import Reveal from './Reveal';
import { COPY } from '../lib/content';
import { instagramLink, isPlaceholder, scrollToId, whatsappLink } from '../lib/media';
import type { SiteSettings } from '../lib/types';

/** CTA + футер из брендинг.html: тёмный фон, логотип, «Book your flight.» */
export default function Footer({ settings, onBookClick }: { settings: SiteSettings; onBookClick?: () => void }) {
  const book = onBookClick ?? (() => scrollToId('booking'));
  const wa = whatsappLink(settings.contact_whatsapp);
  const ig = instagramLink(settings.contact_instagram);
  const mail = isPlaceholder(settings.contact_email) ? undefined : `mailto:${settings.contact_email}`;
  const tel = isPlaceholder(settings.contact_phone) ? undefined : `tel:${settings.contact_phone.replace(/[^\d+]/g, '')}`;

  const contacts: { label: string; value: string; href?: string }[] = [
    { label: 'WhatsApp', value: settings.contact_whatsapp, href: wa },
    { label: 'Phone', value: settings.contact_phone, href: tel },
    { label: 'Email', value: settings.contact_email, href: mail },
    { label: 'Instagram', value: settings.contact_instagram, href: ig },
  ];

  return (
    <footer className="bg-dark text-white">
      <section className="px-[22px] py-[200px] text-center">
        <Reveal>
          <AmMark size="clamp(64px, 7vw, 104px)" motion="orbit" hover className="am-mark--block mb-8" />
          <BrandLogo
            id={settings.active_logo}
            variants={settings.logo_variants}
            uppercase={settings.logo_case === 'upper'}
            animation={['idle', 'hover']}
            size="clamp(48px,9vw,128px)"
          />
        </Reveal>
        <Reveal d={1}><h2 className="mt-11 text-[length:var(--fs-lead)] font-semibold">{COPY.tagline}</h2></Reveal>
        <Reveal d={2}>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <button type="button" className="btn btn-light" onClick={book}>{COPY.ctaLabel}</button>
            <button type="button" className="btn btn-ghost text-white" onClick={() => scrollToId('top')}>{COPY.backToTop}</button>
          </div>
        </Reveal>

        <div className="mx-auto mt-24 grid max-w-wrap gap-6 text-left sm:grid-cols-2 lg:grid-cols-4">
          {contacts.map((c) => (
            <div key={c.label}>
              <p className="text-[13px] font-semibold uppercase tracking-[.12em] text-ink-3">{c.label}</p>
              {c.href ? (
                <a href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="mt-2 block text-[17px] font-semibold hover:underline">
                  {c.value}
                </a>
              ) : (
                <p className="mt-2 text-[17px] font-semibold text-white/60">{c.value}</p>
              )}
            </div>
          ))}
        </div>
      </section>
      <div className="mx-auto flex max-w-wrap justify-between gap-5 border-t border-[#1f242b] px-[22px] py-7 text-xs text-ink-2">
        <span>© {new Date().getFullYear()} always.media</span>
        <span>{settings.city}</span>
      </div>
    </footer>
  );
}
