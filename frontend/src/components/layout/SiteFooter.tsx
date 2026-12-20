import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { PAYMENT_CONFIG } from '@/config/payment';
import { fetchLayout, fetchPageContent, safeUrl } from '@/lib/api';
import type { NavigationLinkItem } from '@/types/api';

interface FooterLinkItem {
  label: string;
  to: string;
}

const FALLBACK_QUICK_LINKS: FooterLinkItem[] = [
  { label: 'Explore Collection', to: '/collections' },
  { label: 'Scent Finder Quiz', to: '/quiz' },
  { label: 'About Us', to: '/about' },
  { label: 'Contact Us', to: '/contact' },
];

const FALLBACK_POLICY_LINKS: FooterLinkItem[] = [
  { label: 'Return & Exchange', to: '/policies' },
  { label: 'Shipping Policy', to: '/policies' },
  { label: 'Privacy Policy', to: '/policies' },
  { label: 'Track Order', to: '/track-order' },
];

const PAYMENT_BADGES = ['COD', 'Online Payment (WhatsApp)'] as const;

function normalizeFooterUrl(rawUrl: string): string {
  const sanitized = safeUrl(rawUrl, { allowHash: true, fallback: '/' }) || '/';
  if (sanitized === '#collection' || sanitized === '/#collection') {
    return '/collections';
  }
  if (sanitized === '#quiz-section' || sanitized === '/#quiz-section') {
    return '/quiz';
  }
  if (sanitized === '#track-order' || sanitized === '/#track-order') {
    return '/track-order';
  }
  return sanitized;
}

const rawAdminPath = (import.meta.env.VITE_ADMIN_PATH || '/scentice-ops-7x9k').trim();
const ADMIN_PATH = rawAdminPath.startsWith('/') ? rawAdminPath : `/${rawAdminPath}`;

function mapCmsLinks(
  items: NavigationLinkItem[] | undefined,
  fallback: FooterLinkItem[]
): FooterLinkItem[] {
  if (!items || items.length === 0) {
    return fallback;
  }
  const filtered = items
    .map((item) => ({
      label: item.label,
      to: normalizeFooterUrl(item.url),
    }))
    .filter((item) => !item.to.startsWith('/admin') && !item.to.startsWith(ADMIN_PATH));
  return filtered.length > 0 ? filtered : fallback;
}

const DEFAULT_FOOTER_LOCATION = 'Hyderabad, Pakistan • Nationwide Delivery';

function formatFooterLocation(rawAddress: string): string {
  const cleaned = rawAddress.trim();
  if (!cleaned) return DEFAULT_FOOTER_LOCATION;
  if (/nationwide/i.test(cleaned)) return cleaned;
  return `${cleaned} • Nationwide Delivery`;
}

export function SiteFooter() {
  const [quickLinks, setQuickLinks] =
    useState<FooterLinkItem[]>(FALLBACK_QUICK_LINKS);
  const [policyLinks, setPolicyLinks] =
    useState<FooterLinkItem[]>(FALLBACK_POLICY_LINKS);
  const [locationLine, setLocationLine] = useState<string>(DEFAULT_FOOTER_LOCATION);
  const [cmsWhatsapp, setCmsWhatsapp] = useState<string>(PAYMENT_CONFIG.supportWhatsapp);
  const [cmsInstagram, setCmsInstagram] = useState<string>('scentice.shop');

  useEffect(() => {
    let active = true;
    fetchLayout('/')
      .then((layout) => {
        if (!active || !layout?.navigation_grouped) return;
        const grouped = layout.navigation_grouped;
        setQuickLinks(
          mapCmsLinks(grouped.footer_quick_links, FALLBACK_QUICK_LINKS)
        );
        setPolicyLinks(
          mapCmsLinks(grouped.footer_policies, FALLBACK_POLICY_LINKS)
        );
      })
      .catch(() => {
        // Retain canonical fallback footer links if CMS layout API is unavailable
      });

    async function hydrateContactMeta() {
      const applyContactObj = (obj: Record<string, unknown>) => {
        if (typeof obj.address === 'string' && obj.address.trim()) {
          setLocationLine(formatFooterLocation(obj.address));
        }
        if (typeof obj.whatsapp === 'string' && obj.whatsapp.trim()) {
          setCmsWhatsapp(obj.whatsapp.trim());
        }
        if (typeof obj.instagram === 'string' && obj.instagram.trim()) {
          setCmsInstagram(obj.instagram.trim().replace(/^@+/, ''));
        }
      };

      try {
        const page = await fetchPageContent('contact');
        if (!active || !page?.content_json) return;
        const parsed: unknown = JSON.parse(page.content_json);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          applyContactObj(parsed as Record<string, unknown>);
          return;
        }
      } catch {
        // Fallback to /api/layout?route=/contact
      }

      try {
        const layout = await fetchLayout('/contact');
        if (!active) return;
        const contactComp = layout.components?.find(
          (comp) => comp.name.toUpperCase() === 'CONTACT'
        );
        if (contactComp?.content) {
          applyContactObj(contactComp.content);
        }
      } catch {
        // Keep defaults
      }
    }

    void hydrateContactMeta();

    return () => {
      active = false;
    };
  }, []);

  const whatsappDigits = cmsWhatsapp.replace(/[^0-9]/g, '') || '923161744253';
  const whatsappHref =
    safeUrl(`https://wa.me/${whatsappDigits}`, { fallback: '#' }) || '#';
  const cleanInsta = cmsInstagram.replace(/^@+/, '').trim() || 'scentice.shop';
  const instagramHref =
    safeUrl(`https://instagram.com/${cleanInsta}`, { fallback: '#' }) || '#';

  return (
    <footer className="border-t border-white/15 bg-obsidian-surface text-obsidian-text">
      <div className="mx-auto max-w-container px-5 py-16 md:px-8 lg:px-20">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          {/* Column 1: Brand Manifesto */}
          <div className="space-y-4">
            <Link to="/" className="inline-block">
              <span className="font-serif text-2xl font-normal uppercase tracking-[0.26em] text-obsidian-text">
                SCENTICE
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-obsidian-muted">
              Born in Pakistan with an architectural vision — compounding rare
              agarwood, saffron, and luminous botanicals into 50ml flacons engineered
              for enduring presence.
            </p>
            <div className="pt-1">
              <a
                href={instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-primary transition-colors hover:text-gold-hover"
              >
                <span>@{cleanInsta}</span>
              </a>
            </div>
          </div>

          {/* Column 2: Quick Navigation (CMS Hydrated) */}
          <div>
            <h3 className="eyebrow-label mb-5 text-gold-primary">
              Navigation
            </h3>
            <ul className="space-y-3">
              {quickLinks.map((item) => (
                <li key={`${item.label}-${item.to}`}>
                  <Link
                    to={item.to}
                    className="text-sm text-obsidian-muted transition-colors hover:text-obsidian-text"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/quiz"
                  className="text-sm text-obsidian-muted transition-colors hover:text-obsidian-text"
                >
                  Scent Finder Quiz
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: House Policies & Tracking (CMS Hydrated) */}
          <div>
            <h3 className="eyebrow-label mb-5 text-gold-primary">
              Policies &amp; Care
            </h3>
            <ul className="space-y-3">
              {policyLinks.map((item) => (
                <li key={`${item.label}-${item.to}`}>
                  <Link
                    to={item.to}
                    className="text-sm text-obsidian-muted transition-colors hover:text-obsidian-text"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/track-order"
                  className="text-sm text-obsidian-muted transition-colors hover:text-obsidian-text"
                >
                  Order Verification
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Concierge & Payment Trust */}
          <div className="space-y-5">
            <div>
              <h3 className="eyebrow-label mb-4 text-gold-primary">
                Client Concierge
              </h3>
              <p className="text-xs leading-relaxed text-obsidian-muted">
                {locationLine}
              </p>
              <div className="mt-3">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Chat with Scentice on WhatsApp"
                  title="Chat with Scentice on WhatsApp"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gold-primary/35 bg-[#121216] text-gold-primary transition-colors duration-200 hover:border-gold-primary hover:bg-gold-primary hover:text-obsidian-bg"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-[18px] w-[18px]"
                    aria-hidden="true"
                  >
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                </a>
              </div>
            </div>

            <div>
              <p className="eyebrow-label mb-2.5 flex items-center gap-1.5 text-obsidian-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-gold-primary" aria-hidden="true" />
                <span>Accepted Payments</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {PAYMENT_BADGES.map((method) => (
                  <span
                    key={method}
                    className="rounded-full border border-white/15 bg-obsidian-card px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-obsidian-text"
                  >
                    {method}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Hairline */}
        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-8 text-xs text-obsidian-muted sm:flex-row sm:items-center">
          <p>
            &copy; {new Date().getFullYear()} SCENTICE. All rights reserved.
          </p>
          <p className="text-[11px] uppercase tracking-[0.18em]">
            50ml Signature Editions &bull; Crafted for Pakistan
          </p>
        </div>
      </div>
    </footer>
  );
}
