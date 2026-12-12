import { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { ArrowRight, Compass, MessageCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { ToastProvider, ToastViewport } from '@/components/common/ToastViewport';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { CartDrawerPreview } from '@/components/layout/CartDrawerPreview';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { PAYMENT_CONFIG } from '@/config/payment';
import { CartProvider, useCart } from '@/context/CartContext';
import { safeUrl } from '@/lib/api';
import { formatPKR } from '@/lib/utils';
import { CollectionsPage } from '@/pages/CollectionsPage';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { ProductDetailPage } from '@/pages/ProductDetailPage';
import { QuizPage } from '@/pages/QuizPage';

interface PhaseTwoRouteConfig {
  eyebrow: string;
  title: string;
  description: string;
  highlights: string[];
  quickLinkLabel?: string;
  quickLinkTo?: string;
}

const PHASE_TWO_ROUTES: Record<
  'checkout' | 'track-order' | 'about' | 'contact' | 'policies' | 'admin',
  PhaseTwoRouteConfig
> = {
  checkout: {
    eyebrow: 'Phase 2 Commerce',
    title: 'Pakistani Checkout & Dispatch',
    description:
      'Localized nationwide checkout supporting Cash on Delivery (COD), EasyPaisa, JazzCash, and Meezan Bank IBFT with coupon validation launches in Phase 2.',
    highlights: [
      'Free nationwide delivery above PKR 5,000 (PKR 200 flat fee below)',
      'Instant SCT-KHI order reference generation upon confirmation',
      'AES-256 encrypted delivery details across all 7 Pakistani provinces',
    ],
  },
  'track-order': {
    eyebrow: 'Phase 2 Order Timeline',
    title: 'Dedicated Order Verification',
    description:
      'The dedicated multi-stage order tracking route arrives in Phase 2. You can verify any existing order reference immediately using the live tracker on our Storefront.',
    highlights: [
      'Real-time status checks via /api/orders/verify/{reference}',
      'Supports Pending Verification, Verified, Shipped, and Delivered states',
    ],
    quickLinkLabel: 'Open Live Storefront Tracker',
    quickLinkTo: '/#track-order',
  },
  about: {
    eyebrow: 'Phase 2 Editorial',
    title: 'The House of Scentice',
    description:
      'Our dedicated brand story dossier launches in Phase 2. Explore our craftsmanship chapters, stats, and founder manifesto directly on the Storefront.',
    highlights: [
      '8 signature compositions in 50ml glass flacons',
      'Blended for South Asian warmth and cold-evening projection',
    ],
    quickLinkLabel: 'Read House Story Section',
    quickLinkTo: '/#story',
  },
  contact: {
    eyebrow: 'Phase 2 Concierge',
    title: 'Lahore Showroom & Support',
    description:
      'The full interactive showroom directory and map embed launch in Phase 2. Reach our fragrance concierge directly via phone or WhatsApp below.',
    highlights: [
      `Phone Support: ${PAYMENT_CONFIG.supportPhone}`,
      'Showroom 12, Premium Mall, Gulberg III, Lahore (Mon–Sat: 11:00 AM – 09:00 PM)',
    ],
  },
  policies: {
    eyebrow: 'Phase 2 Assurance',
    title: 'Shipping, Returns & Privacy',
    description:
      'Our interactive tabbed policies hub arrives in Phase 2. Key house guarantees remain active across every order today.',
    highlights: [
      'Shipping: 2–4 working days in Karachi, Lahore & Islamabad; free above PKR 5,000',
      'Exchanges: 48-hour transit damage or incorrect-bottle replacement guarantee',
      'Security: Customer delivery PII encrypted at rest with AES-256 Fernet',
    ],
  },
  admin: {
    eyebrow: 'Phase 2 Operations',
    title: 'Scentice Admin Studio Console',
    description:
      'The cookie-authenticated Admin Studio for managing orders, inventory, collections, coupons, review moderation, and CMS layouts launches in Phase 2.',
    highlights: [
      'HttpOnly session cookie authentication (zero browser token storage)',
      'Order verification, status dispatch, and catalog management',
    ],
  },
};

function PhaseTwoPlaceholder({
  routeKey,
}: {
  routeKey: keyof typeof PHASE_TWO_ROUTES;
}) {
  const config = PHASE_TWO_ROUTES[routeKey];
  const { totalBottles, total, openDrawer } = useCart();

  const whatsappDigits = PAYMENT_CONFIG.supportWhatsapp.replace(/[^0-9]/g, '');
  const whatsappHref =
    safeUrl(`https://wa.me/${whatsappDigits}`, { fallback: '#' }) || '#';

  return (
    <section className="surface-obsidian flex min-h-[70vh] items-center justify-center bg-obsidian-bg px-5 py-20 text-obsidian-text md:px-8">
      <div className="w-full max-w-2xl border border-gold-primary/25 bg-obsidian-surface p-8 sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
          <p className="eyebrow-label flex items-center gap-2 text-gold-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{config.eyebrow}</span>
          </p>
          <span className="rounded-pill border border-gold-primary/40 bg-obsidian-bg px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-primary">
            Coming in Phase 2
          </span>
        </div>

        <h1 className="section-heading mt-6 text-obsidian-text">{config.title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-obsidian-muted sm:text-base">
          {config.description}
        </p>

        {routeKey === 'checkout' && totalBottles > 0 ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-gold-primary/30 bg-obsidian-card p-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-primary">
                Current Bag Summary
              </p>
              <p className="mt-1 text-sm text-obsidian-text">
                {totalBottles} {totalBottles === 1 ? 'bottle' : 'bottles'} &bull;{' '}
                <span className="font-mono text-gold-primary">
                  {formatPKR(total)}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={openDrawer}
              className="border border-white/20 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary"
            >
              Review Bag
            </button>
          </div>
        ) : null}

        <ul className="mt-6 space-y-2.5 border-t border-white/10 pt-6">
          {config.highlights.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2.5 text-xs leading-relaxed text-obsidian-muted sm:text-sm"
            >
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-gold-primary"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-white/10 pt-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 bg-gold-primary px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-bg transition-colors hover:bg-gold-hover"
          >
            <span>Return to Storefront</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          <Link
            to="/collections"
            className="inline-flex items-center gap-2 border border-white/20 px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary"
          >
            <Compass className="h-3.5 w-3.5 text-gold-primary" aria-hidden="true" />
            <span>Explore Catalog</span>
          </Link>

          {config.quickLinkTo && config.quickLinkLabel ? (
            <Link
              to={config.quickLinkTo}
              className="inline-flex items-center gap-2 border border-gold-primary/35 px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold-primary transition-colors hover:bg-gold-primary/10"
            >
              <span>{config.quickLinkLabel}</span>
            </Link>
          ) : null}

          {routeKey === 'contact' ? (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 border border-gold-primary/40 px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold-primary transition-colors hover:bg-gold-primary hover:text-obsidian-bg"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>WhatsApp Concierge</span>
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const targetId = hash.slice(1);
      const tryScroll = () => {
        const element = document.getElementById(targetId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return true;
        }
        return false;
      };

      if (!tryScroll()) {
        const frameId = window.requestAnimationFrame(() => {
          if (!tryScroll()) {
            window.setTimeout(tryScroll, 150);
          }
        });
        return () => window.cancelAnimationFrame(frameId);
      }
      return;
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
}

function AppShell() {
  return (
    <div className="flex min-h-screen flex-col bg-obsidian-bg text-obsidian-text">
      <ScrollManager />
      <AnnouncementBar />
      <SiteHeader />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/collections" element={<CollectionsPage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          <Route path="/product" element={<ProductDetailPage />} />
          <Route path="/quiz" element={<QuizPage />} />

          {/* Phase 2 Branded Placeholders */}
          <Route
            path="/checkout"
            element={<PhaseTwoPlaceholder routeKey="checkout" />}
          />
          <Route
            path="/track-order"
            element={<PhaseTwoPlaceholder routeKey="track-order" />}
          />
          <Route
            path="/about"
            element={<PhaseTwoPlaceholder routeKey="about" />}
          />
          <Route
            path="/contact"
            element={<PhaseTwoPlaceholder routeKey="contact" />}
          />
          <Route
            path="/policies"
            element={<PhaseTwoPlaceholder routeKey="policies" />}
          />
          <Route
            path="/admin"
            element={<PhaseTwoPlaceholder routeKey="admin" />}
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      <SiteFooter />
      <CartDrawerPreview />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider withViewport={false}>
        <CartProvider>
          <AppShell />
          <ToastViewport />
        </CartProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
