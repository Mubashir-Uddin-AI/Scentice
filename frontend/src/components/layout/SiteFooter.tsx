import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { PAYMENT_CONFIG } from '@/config/payment';
import { fetchLayout, safeUrl } from '@/lib/api';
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
  { label: 'Track Order', to: '/#track-order' },
];

const PAYMENT_BADGES = ['COD', 'EasyPaisa', 'JazzCash', 'IBFT'] as const;

function normalizeFooterUrl(rawUrl: string): string {
  const sanitized = safeUrl(rawUrl, { allowHash: true, fallback: '/' }) || '/';
  if (sanitized === '#collection' || sanitized === '/#collection') {
    return '/collections';
  }
  if (sanitized === '#quiz-section' || sanitized === '/#quiz-section') {
    return '/quiz';
  }
  return sanitized;
}

function mapCmsLinks(
  items: NavigationLinkItem[] | undefined,
  fallback: FooterLinkItem[]
): FooterLinkItem[] {
  if (!items || items.length === 0) {
    return fallback;
  }
  return items.map((item) => ({
    label: item.label,
    to: normalizeFooterUrl(item.url),
  }));
}

export function SiteFooter() {
  const [quickLinks, setQuickLinks] =
    useState<FooterLinkItem[]>(FALLBACK_QUICK_LINKS);
  const [policyLinks, setPolicyLinks] =
    useState<FooterLinkItem[]>(FALLBACK_POLICY_LINKS);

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

    return () => {
      active = false;
    };
  }, []);

  const whatsappDigits = PAYMENT_CONFIG.supportWhatsapp.replace(/[^0-9]/g, '');
  const whatsappHref =
    safeUrl(`https://wa.me/${whatsappDigits}`, { fallback: '#' }) || '#';
  const telHref =
    safeUrl(`tel:${PAYMENT_CONFIG.supportPhone.replace(/\s+/g, '')}`, {
      allowTel: true,
      fallback: '#',
    }) || '#';
  const instagramHref =
    safeUrl('https://instagram.com/scentice.shop', { fallback: '#' }) || '#';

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
                <span>@scentice.shop</span>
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
              <li>
                <Link
                  to="/admin"
                  className="text-sm text-obsidian-muted transition-colors hover:text-obsidian-text"
                >
                  Admin Studio
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Concierge & Payment Trust */}
          <div className="space-y-5">
            <div>
              <h3 className="eyebrow-label mb-4 text-gold-primary">
                Concierge &amp; Showroom
              </h3>
              <p className="text-xs leading-relaxed text-obsidian-muted">
                Gulberg III, Lahore • Nationwide Pakistan Dispatch
              </p>
              <div className="mt-3 space-y-2">
                <a
                  href={telHref}
                  className="flex items-center gap-2 text-sm text-obsidian-text transition-colors hover:text-gold-primary"
                >
                  <Phone className="h-3.5 w-3.5 text-gold-primary" aria-hidden="true" />
                  <span className="font-mono text-xs">{PAYMENT_CONFIG.supportPhone}</span>
                </a>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold-primary transition-colors hover:text-gold-hover"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>WhatsApp Concierge</span>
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
                    className="rounded-pill border border-white/15 bg-obsidian-card px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-obsidian-text"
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
