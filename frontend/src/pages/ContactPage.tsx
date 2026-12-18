import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  PackageSearch,
  Phone,
} from 'lucide-react';
import { PAYMENT_CONFIG } from '@/config/payment';
import {
  fetchLayout,
  fetchPageContent,
  safeGoogleMapsEmbedUrl,
  safeUrl,
} from '@/lib/api';
import type { ContactPageContent } from '@/types/api';

const DEFAULT_CONTACT_DATA: ContactPageContent = {
  phone: PAYMENT_CONFIG.supportPhone,
  whatsapp: PAYMENT_CONFIG.supportWhatsapp,
  instagram: 'scentice.shop',
  email: 'support@scentice.pk',
  address: 'Showroom 12, Premium Mall, Gulberg III, Lahore, Pakistan',
  timings: 'Mon - Sat: 11:00 AM - 09:00 PM',
  map_embed: '',
};

function readContactString(
  source: Record<string, unknown>,
  key: keyof ContactPageContent,
  fallback: string
): string {
  const val = source[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

function mergeContactRecord(
  source: Record<string, unknown>,
  base: ContactPageContent
): ContactPageContent {
  return {
    phone: readContactString(source, 'phone', base.phone),
    whatsapp: readContactString(source, 'whatsapp', base.whatsapp),
    instagram: readContactString(source, 'instagram', base.instagram),
    email: readContactString(source, 'email', base.email),
    address: readContactString(source, 'address', base.address),
    timings: readContactString(source, 'timings', base.timings),
    map_embed: readContactString(source, 'map_embed', base.map_embed),
  };
}

export function ContactPage() {
  const [contact, setContact] = useState<ContactPageContent>(DEFAULT_CONTACT_DATA);

  useEffect(() => {
    document.title = 'Contact Us | SCENTICE';
    let active = true;

    async function hydrateContact() {
      try {
        const layout = await fetchLayout('/contact');
        if (!active) return;

        const contactComp = layout.components?.find(
          (comp) => comp.name.toUpperCase() === 'CONTACT'
        );
        if (contactComp?.content) {
          setContact(mergeContactRecord(contactComp.content, DEFAULT_CONTACT_DATA));
          return;
        }
      } catch {
        // Fallback to /api/pages/contact
      }

      try {
        const page = await fetchPageContent('contact');
        if (!active || !page?.content_json) return;

        const parsed: unknown = JSON.parse(page.content_json);
        if (parsed && typeof parsed === 'object') {
          setContact((prev) =>
            mergeContactRecord(parsed as Record<string, unknown>, prev)
          );
        }
      } catch {
        // Retain config-backed Scentice defaults
      }
    }

    void hydrateContact();
    return () => {
      active = false;
    };
  }, []);

  const telHref =
    safeUrl(`tel:${contact.phone.replace(/\s+/g, '')}`, {
      allowTel: true,
      fallback: '#',
    }) || '#';

  const whatsappDigits = contact.whatsapp.replace(/[^0-9]/g, '');
  const whatsappHref =
    safeUrl(`https://wa.me/${whatsappDigits}`, { fallback: '#' }) || '#';

  const mailHref =
    safeUrl(`mailto:${contact.email.trim()}`, {
      allowMailto: true,
      fallback: '#',
    }) || '#';

  const cleanInstagramHandle = contact.instagram.replace(/^@+/, '').trim();
  const instagramHref =
    safeUrl(`https://instagram.com/${cleanInstagramHandle}`, { fallback: '#' }) ||
    '#';

  const validatedMapUrl = safeGoogleMapsEmbedUrl(contact.map_embed);

  return (
    <div className="surface-ivory min-h-[75vh] bg-ivory-bg text-ivory-ink">
      <div className="mx-auto max-w-container px-5 pb-14 pt-20 md:px-8 lg:px-20 lg:pb-20 lg:pt-28">
        {/* Header */}
        <div className="scroll-mt-24 max-w-2xl">
          <p className="eyebrow-label text-gold-ink">Client Concierge</p>
          <h1 className="section-heading mt-3 text-ivory-ink">
            Visit &amp; Reach Scentice
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ivory-muted sm:text-base">
            Speak directly with our fragrance advisors for personalized scent
            layering guidance, corporate gifting, or dispatch updates across
            Pakistan.
          </p>
        </div>

        {/* 4 Concierge Direct Cards */}
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <a
            href={telHref}
            className="group flex flex-col justify-between rounded-2xl border border-ivory-border bg-ivory-elevated p-6 transition-colors hover:border-gold-accent"
          >
            <div className="flex items-center justify-between">
              <span className="eyebrow-label text-gold-ink">Telephone</span>
              <Phone
                className="h-4 w-4 text-ivory-muted transition-colors group-hover:text-gold-ink"
                aria-hidden="true"
              />
            </div>
            <div className="mt-6">
              <p className="font-mono text-base font-semibold text-ivory-ink">
                {contact.phone}
              </p>
              <p className="mt-1 text-xs text-ivory-muted">
                Direct showroom &amp; order desk
              </p>
            </div>
          </a>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col justify-between rounded-2xl border border-ivory-border bg-ivory-elevated p-6 transition-colors hover:border-gold-accent"
          >
            <div className="flex items-center justify-between">
              <span className="eyebrow-label text-gold-ink">WhatsApp</span>
              <MessageCircle
                className="h-4 w-4 text-ivory-muted transition-colors group-hover:text-gold-ink"
                aria-hidden="true"
              />
            </div>
            <div className="mt-6">
              <p className="font-serif text-xl font-medium text-ivory-ink">
                Instant Chat
              </p>
              <p className="mt-1 text-xs text-ivory-muted">
                Scent consultation &amp; tracking help
              </p>
            </div>
          </a>

          <a
            href={mailHref}
            className="group flex flex-col justify-between rounded-2xl border border-ivory-border bg-ivory-elevated p-6 transition-colors hover:border-gold-accent"
          >
            <div className="flex items-center justify-between">
              <span className="eyebrow-label text-gold-ink">Email</span>
              <Mail
                className="h-4 w-4 text-ivory-muted transition-colors group-hover:text-gold-ink"
                aria-hidden="true"
              />
            </div>
            <div className="mt-6">
              <p className="truncate text-sm font-semibold text-ivory-ink">
                {contact.email}
              </p>
              <p className="mt-1 text-xs text-ivory-muted">
                Client care &amp; private events
              </p>
            </div>
          </a>

          <a
            href={instagramHref}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col justify-between rounded-2xl border border-ivory-border bg-ivory-elevated p-6 transition-colors hover:border-gold-accent"
          >
            <div className="flex items-center justify-between">
              <span className="eyebrow-label text-gold-ink">Instagram</span>
              <ArrowUpRight
                className="h-4 w-4 text-ivory-muted transition-colors group-hover:text-gold-ink"
                aria-hidden="true"
              />
            </div>
            <div className="mt-6">
              <p className="font-mono text-sm font-semibold text-ivory-ink">
                @{cleanInstagramHandle}
              </p>
              <p className="mt-1 text-xs text-ivory-muted">
                Releases &amp; atelier dispatches
              </p>
            </div>
          </a>
        </div>

        {/* Two-Column Showroom Details + Verified Map Panel */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-2xl border border-ivory-border bg-ivory-elevated p-6 sm:p-8 lg:col-span-5">
            <div className="space-y-6">
              <div>
                <p className="eyebrow-label text-gold-ink">Flagship Boutique</p>
                <h2 className="mt-2 font-serif text-2xl font-normal text-ivory-ink sm:text-3xl">
                  Lahore Showroom
                </h2>
              </div>

              <div className="space-y-5 border-t border-ivory-border pt-6">
                <div className="flex items-start gap-3">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-muted">
                      Address
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-ivory-ink">
                      {contact.address}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock
                    className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-muted">
                      Showroom Hours
                    </p>
                    <p className="mt-1 text-sm text-ivory-ink">
                      {contact.timings}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 space-y-3 border-t border-ivory-border pt-6">
              <Link
                to="/track-order"
                className="flex w-full items-center justify-between rounded-lg border border-ivory-border bg-ivory-surface px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-ivory-ink transition-colors hover:border-gold-accent hover:text-gold-ink"
              >
                <span className="flex items-center gap-2">
                  <PackageSearch className="h-4 w-4 text-gold-ink" aria-hidden="true" />
                  <span>Verify Order Status</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>

              <Link
                to="/policies"
                className="flex w-full items-center justify-between rounded-lg border border-ivory-border bg-ivory-bg px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-ivory-ink transition-colors hover:border-gold-accent hover:text-gold-ink"
              >
                <span>Shipping &amp; Exchange Policies</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-ivory-border bg-ivory-elevated lg:col-span-7">
            {validatedMapUrl ? (
              <div className="h-full min-h-[340px] w-full">
                <iframe
                  src={validatedMapUrl}
                  title="Scentice Lahore Showroom Location Map"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-full min-h-[340px] w-full border-0 lg:min-h-[420px]"
                />
              </div>
            ) : (
              <div className="flex h-full min-h-[340px] flex-col items-center justify-center bg-ivory-surface p-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-ivory-border bg-ivory-elevated">
                  <MapPin className="h-5 w-5 text-gold-ink" aria-hidden="true" />
                </div>
                <p className="eyebrow-label mt-4 text-gold-ink">
                  Gulberg III &bull; Lahore
                </p>
                <h3 className="mt-2 font-serif text-2xl font-normal text-ivory-ink">
                  Showroom Directions
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-ivory-muted">
                  {contact.address}
                </p>
                <p className="mt-1 text-xs text-ivory-muted">{contact.timings}</p>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-flex items-center gap-2 rounded-lg border border-gold-accent bg-ivory-elevated px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-ink transition-colors hover:bg-gold-primary hover:text-obsidian-bg"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Request Pin on WhatsApp</span>
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ContactPage;
