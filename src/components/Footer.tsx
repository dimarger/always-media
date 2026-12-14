import BrandLogo from './BrandLogo';
import { LineReveal } from '../motion/ScrollChoreography';
import { LusionButton, RollText, ScrambleText, SplitText } from '../motion/TextMotion';
import { COPY } from '../lib/content';
import { instagramLink, isPlaceholder, scrollToId, whatsappLink } from '../lib/media';
import type { SiteSettings } from '../lib/types';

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
      <section className="mx-auto max-w-wrap px-[22px] pb-24 pt-[170px] text-center">
        <BrandLogo
          id={settings.active_logo}
          variants={settings.logo_variants}
          version="stop"
          uppercase={settings.logo_case === 'upper'}
          animation={['idle', 'hover']}
          size="clamp(44px, 8.5vw, 122px)"
        />
        <h2 className="mt-10 text-[length:var(--fs-lead)] font-medium text-white/85">
          <SplitText text={COPY.tagline} mode="words" />
        </h2>
        <div className="mt-9 flex flex-wrap justify-center gap-4">
          <LusionButton type="button" variant="light" onClick={book}>
            {COPY.ctaLabel}
          </LusionButton>
          <LusionButton type="button" variant="ghost" dot={false} className="!text-white/80 hover:!text-white" onClick={() => scrollToId('top')}>
            {COPY.backToTop}
          </LusionButton>
        </div>

        <LineReveal tone="dark" className="mt-24" />
        <div className="mt-12 grid gap-8 text-left sm:grid-cols-2 lg:grid-cols-4">
          {contacts.map((c) => (
            <div key={c.label}>
              <p className="font-mono-brand text-[11px] uppercase tracking-[.14em] text-white/40">
                <ScrambleText text={c.label} />
              </p>
              {c.href ? (
                <a
                  href={c.href}
                  target={c.href.startsWith('http') ? '_blank' : undefined}
                  rel="noreferrer"
                  className="l-roll-host mt-2.5 block text-[17px] font-medium text-white transition-colors hover:text-signal"
                >
                  <RollText text={c.value} />
                </a>
              ) : (
                <p className="mt-2.5 text-[17px] font-medium text-white/50">{c.value}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="mx-auto flex max-w-wrap justify-between gap-5 border-t border-white/10 px-[22px] py-7 text-xs text-white/45">
        <span>© {new Date().getFullYear()} always.media</span>
        <span>{settings.city}</span>
      </div>
    </footer>
  );
}
