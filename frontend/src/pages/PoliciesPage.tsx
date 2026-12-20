import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Lock,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PAYMENT_CONFIG } from '@/config/payment';
import { fetchLayout, fetchPageContent, safeUrl } from '@/lib/api';
import type { PoliciesPageContent } from '@/types/api';

type PolicyTabKey = 'shipping' | 'returns' | 'privacy';

const VALID_TABS = new Set<PolicyTabKey>(['shipping', 'returns', 'privacy']);

function resolveDefaultPolicies(): PoliciesPageContent {
  return {
    shipping: {
      title: 'Shipping Policy',
      content:
        'We deliver across all 7 regions of Pakistan. Orders above PKR 5,000 qualify for complimentary nationwide shipping. For orders below the threshold, a flat delivery fee of PKR 200 applies. Standard dispatch is 2–4 working days for major cities (Karachi, Lahore, Islamabad) and 3–6 working days for other regions.',
    },
    returns: {
      title: 'Exchange & Return Policy',
      content: `Due to the intimate nature of fine fragrances, we accept exchanges or replacements exclusively for bottles that arrive damaged in transit or fulfilled incorrectly. Please inspect your parcel upon receipt and message our WhatsApp concierge (${PAYMENT_CONFIG.supportPhone}) within 48 hours of delivery with clear photographs.`,
    },
    privacy: {
      title: 'Privacy & Security Policy',
      content:
        'Your privacy is foundational to our house. Customer checkout details — including phone numbers and delivery addresses — are encrypted in transit and at rest using AES-256 Fernet cryptography. We never sell customer records or store third-party banking credentials on our servers.',
    },
  };
}

function parseHashToTab(hash: string): PolicyTabKey | null {
  const normalized = hash.replace(/^#/, '').trim().toLowerCase();
  if (VALID_TABS.has(normalized as PolicyTabKey)) {
    return normalized as PolicyTabKey;
  }
  return null;
}

export function PoliciesPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const [policies, setPolicies] = useState<PoliciesPageContent>(() =>
    resolveDefaultPolicies()
  );
  const [activeTab, setActiveTab] = useState<PolicyTabKey>(
    () => parseHashToTab(location.hash) ?? 'shipping'
  );

  useEffect(() => {
    const hashTab = parseHashToTab(location.hash);
    if (hashTab) {
      setActiveTab(hashTab);
    }
  }, [location.hash]);

  useEffect(() => {
    document.title = 'House Policies | SCENTICE';
    let active = true;

    async function hydratePolicies() {
      const defaults = resolveDefaultPolicies();

      try {
        const layout = await fetchLayout('/policies');
        if (!active) return;

        const comp = layout.components?.find(
          (item) => item.name.toUpperCase() === 'POLICIES'
        );
        if (comp?.content) {
          const c = comp.content;
          setPolicies({
            shipping: {
              title:
                typeof c.shipping_title === 'string' && c.shipping_title.trim()
                  ? c.shipping_title.trim()
                  : defaults.shipping.title,
              content:
                typeof c.shipping_content === 'string' &&
                c.shipping_content.trim()
                  ? c.shipping_content.trim()
                  : defaults.shipping.content,
            },
            returns: {
              title:
                typeof c.returns_title === 'string' && c.returns_title.trim()
                  ? c.returns_title.trim()
                  : defaults.returns.title,
              content:
                typeof c.returns_content === 'string' && c.returns_content.trim()
                  ? c.returns_content.trim()
                  : defaults.returns.content,
            },
            privacy: {
              title:
                typeof c.privacy_title === 'string' && c.privacy_title.trim()
                  ? c.privacy_title.trim()
                  : defaults.privacy.title,
              content:
                typeof c.privacy_content === 'string' && c.privacy_content.trim()
                  ? c.privacy_content.trim()
                  : defaults.privacy.content,
            },
          });
          return;
        }
      } catch {
        // Fallback to /api/pages/policies
      }

      try {
        const page = await fetchPageContent('policies');
        if (!active || !page?.content_json) return;

        const parsed: unknown = JSON.parse(page.content_json);
        if (parsed && typeof parsed === 'object') {
          const record = parsed as Partial<PoliciesPageContent>;
          setPolicies((prev) => ({
            shipping: {
              title: record.shipping?.title?.trim() || prev.shipping.title,
              content: record.shipping?.content?.trim() || prev.shipping.content,
            },
            returns: {
              title: record.returns?.title?.trim() || prev.returns.title,
              content: record.returns?.content?.trim() || prev.returns.content,
            },
            privacy: {
              title: record.privacy?.title?.trim() || prev.privacy.title,
              content: record.privacy?.content?.trim() || prev.privacy.content,
            },
          }));
        }
      } catch {
        // Retain clean Scentice defaults
      }
    }

    void hydratePolicies();
    return () => {
      active = false;
    };
  }, []);

  const handleTabChange = (nextValue: string) => {
    if (!VALID_TABS.has(nextValue as PolicyTabKey)) return;
    const typed = nextValue as PolicyTabKey;
    setActiveTab(typed);
    navigate(`#${typed}`, { replace: true });
  };

  const whatsappDigits = PAYMENT_CONFIG.supportWhatsapp.replace(/[^0-9]/g, '');
  const whatsappHref =
    safeUrl(`https://wa.me/${whatsappDigits}`, { fallback: '#' }) || '#';

  return (
    <div className="surface-ivory min-h-[75vh] bg-ivory-bg text-ivory-ink">
      <div className="mx-auto max-w-container px-5 py-12 md:px-8 lg:px-20 lg:py-20">
        {/* Header */}
        <div className="mx-auto max-w-3xl text-center">
          <p className="eyebrow-label inline-flex items-center gap-2 text-gold-ink">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>House Guarantees</span>
          </p>
          <h1 className="section-heading mt-3 text-ivory-ink">
            Shipping, Returns &amp; Privacy
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ivory-muted sm:text-base">
            Transparent service standards for nationwide fragrance delivery,
            transit protection, and encrypted checkout security across Pakistan.
          </p>
        </div>

        {/* Accessible Interactive Policy Tabs */}
        <div className="mx-auto mt-10 max-w-4xl">
          <Tabs value={activeTab} onValueChange={handleTabChange}>
            <TabsList
              aria-label="Scentice Policy Sections"
              className="flex w-full overflow-x-auto border-b border-ivory-border"
            >
              <TabsTrigger
                value="shipping"
                className="flex-1 gap-2 px-4 py-3.5 text-[11px] text-ivory-muted data-[state=active]:border-gold-accent data-[state=active]:text-ivory-ink"
              >
                <Truck className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
                <span>Shipping</span>
              </TabsTrigger>

              <TabsTrigger
                value="returns"
                className="flex-1 gap-2 px-4 py-3.5 text-[11px] text-ivory-muted data-[state=active]:border-gold-accent data-[state=active]:text-ivory-ink"
              >
                <RefreshCw className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
                <span>Returns &amp; Exchanges</span>
              </TabsTrigger>

              <TabsTrigger
                value="privacy"
                className="flex-1 gap-2 px-4 py-3.5 text-[11px] text-ivory-muted data-[state=active]:border-gold-accent data-[state=active]:text-ivory-ink"
              >
                <Lock className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
                <span>Privacy &amp; Security</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="shipping" className="mt-6">
              <article className="rounded-2xl border border-ivory-border bg-ivory-elevated p-6 sm:p-10">
                <div className="flex items-center gap-3 border-b border-ivory-border pb-4">
                  <Truck className="h-5 w-5 text-gold-ink" aria-hidden="true" />
                  <h2 className="font-serif text-2xl font-normal text-ivory-ink sm:text-3xl">
                    {policies.shipping.title}
                  </h2>
                </div>

                <p className="mt-5 text-sm leading-relaxed text-ivory-ink sm:text-base sm:leading-loose">
                  {policies.shipping.content}
                </p>

                <div className="mt-8 grid grid-cols-1 gap-4 border-t border-ivory-border pt-6 sm:grid-cols-3">
                  <div className="rounded-xl border border-ivory-border bg-ivory-surface p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-ink">
                      Free Shipping Tier
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold text-ivory-ink">
                      Above PKR 5,000
                    </p>
                  </div>
                  <div className="rounded-xl border border-ivory-border bg-ivory-surface p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-ink">
                      Standard Courier Fee
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold text-ivory-ink">
                      PKR 200 Flat
                    </p>
                  </div>
                  <div className="rounded-xl border border-ivory-border bg-ivory-surface p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-ink">
                      Accepted Payments
                    </p>
                    <p className="mt-1 text-sm font-semibold text-ivory-ink">
                      COD &amp; Online Payment (WhatsApp)
                    </p>
                  </div>
                </div>
              </article>
            </TabsContent>

            <TabsContent value="returns" className="mt-6">
              <article className="rounded-2xl border border-ivory-border bg-ivory-elevated p-6 sm:p-10">
                <div className="flex items-center gap-3 border-b border-ivory-border pb-4">
                  <RefreshCw className="h-5 w-5 text-gold-ink" aria-hidden="true" />
                  <h2 className="font-serif text-2xl font-normal text-ivory-ink sm:text-3xl">
                    {policies.returns.title}
                  </h2>
                </div>

                <p className="mt-5 text-sm leading-relaxed text-ivory-ink sm:text-base sm:leading-loose">
                  {policies.returns.content}
                </p>

                <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-ivory-border pt-6 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-ink">
                      48-Hour Claim Window
                    </p>
                    <p className="mt-1 text-xs text-ivory-muted">
                      Share order reference and parcel unboxing photos directly
                      with our support desk.
                    </p>
                  </div>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-gold-accent bg-ivory-surface px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-ink transition-colors hover:bg-gold-primary hover:text-obsidian-bg"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>WhatsApp Support</span>
                  </a>
                </div>
              </article>
            </TabsContent>

            <TabsContent value="privacy" className="mt-6">
              <article className="rounded-2xl border border-ivory-border bg-ivory-elevated p-6 sm:p-10">
                <div className="flex items-center gap-3 border-b border-ivory-border pb-4">
                  <Lock className="h-5 w-5 text-gold-ink" aria-hidden="true" />
                  <h2 className="font-serif text-2xl font-normal text-ivory-ink sm:text-3xl">
                    {policies.privacy.title}
                  </h2>
                </div>

                <p className="mt-5 text-sm leading-relaxed text-ivory-ink sm:text-base sm:leading-loose">
                  {policies.privacy.content}
                </p>

                <div className="mt-8 grid grid-cols-1 gap-4 border-t border-ivory-border pt-6 sm:grid-cols-2">
                  <div className="rounded-xl border border-ivory-border bg-ivory-surface p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-ink">
                      Data At Rest
                    </p>
                    <p className="mt-1 text-sm font-semibold text-ivory-ink">
                      AES-256 Fernet PII Encryption
                    </p>
                  </div>
                  <div className="rounded-xl border border-ivory-border bg-ivory-surface p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-ink">
                      Payment Hygiene
                    </p>
                    <p className="mt-1 text-sm font-semibold text-ivory-ink">
                      COD &amp; WhatsApp Concierge · Zero Card Data Stored
                    </p>
                  </div>
                </div>
              </article>
            </TabsContent>
          </Tabs>

          {/* Bottom Cross-Links */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ivory-border bg-ivory-elevated p-6">
            <p className="text-xs text-ivory-muted sm:text-sm">
              Ready to verify an existing dispatch or speak with our concierge team?
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/track-order"
                className="inline-flex items-center gap-2 rounded-lg bg-ivory-ink px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-bg transition-colors hover:bg-[#292524]"
              >
                <span>Track Order</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-lg border border-ivory-border bg-ivory-bg px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink transition-colors hover:border-gold-accent hover:text-gold-ink"
              >
                <span>Contact Us</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PoliciesPage;
