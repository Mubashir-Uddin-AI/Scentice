import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  PackageSearch,
  Truck,
} from 'lucide-react';
import { ApiError, verifyOrder } from '@/lib/api';
import { cn, formatOrderDate, formatPKR } from '@/lib/utils';
import type { OrderVerifyResponse } from '@/types/api';

export interface TrackOrderSectionProps {
  content?: Record<string, unknown>;
}

const PROGRESSION_STEPS = [
  { key: 'Pending_Verify', label: 'Pending Verify' },
  { key: 'Verified', label: 'Verified' },
  { key: 'Shipped', label: 'Dispatched' },
  { key: 'Delivered', label: 'Delivered' },
] as const;

function getStatusPresentation(status: string): {
  label: string;
  badgeClasses: string;
  stepIndex: number;
  isCancelled: boolean;
} {
  switch (status) {
    case 'Pending_Verify':
      return {
        label: 'Pending Verification',
        badgeClasses: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
        stepIndex: 0,
        isCancelled: false,
      };
    case 'Verified':
      return {
        label: 'Verified',
        badgeClasses: 'border-gold-primary/50 bg-gold-primary/15 text-gold-primary',
        stepIndex: 1,
        isCancelled: false,
      };
    case 'Shipped':
      return {
        label: 'Shipped',
        badgeClasses: 'border-blue-400/40 bg-blue-400/10 text-blue-300',
        stepIndex: 2,
        isCancelled: false,
      };
    case 'Delivered':
      return {
        label: 'Delivered',
        badgeClasses: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
        stepIndex: 3,
        isCancelled: false,
      };
    case 'Cancelled':
      return {
        label: 'Cancelled',
        badgeClasses: 'border-red-400/40 bg-red-400/10 text-red-300',
        stepIndex: -1,
        isCancelled: true,
      };
    default:
      return {
        label: status.replace(/_/g, ' '),
        badgeClasses: 'border-white/20 bg-white/5 text-obsidian-text',
        stepIndex: 0,
        isCancelled: false,
      };
  }
}

export function TrackOrderSection({ content }: TrackOrderSectionProps) {
  const [referenceInput, setReferenceInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderResult, setOrderResult] = useState<OrderVerifyResponse | null>(null);

  const title =
    typeof content?.title === 'string' && content.title.trim()
      ? content.title.trim()
      : 'Track Your Order';
  const rawSubtitle =
    typeof content?.subtitle === 'string' && content.subtitle.trim()
      ? content.subtitle.trim()
      : 'Enter your Scentice order reference (e.g. SCT-KHI-4F2A9B7C1E) to inspect live verification and nationwide courier status.';
  const rawPlaceholder =
    typeof content?.placeholder === 'string' &&
    content.placeholder.trim() &&
    content.placeholder.trim() !== 'ORD-XXXXXX'
      ? content.placeholder.trim()
      : 'SCT-KHI-XXXXXXXXXX';
  const buttonLabel =
    typeof content?.button_label === 'string' && content.button_label.trim()
      ? content.button_label.trim()
      : 'Track Order';

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = referenceInput.trim().toUpperCase();
    if (!trimmed) {
      setError('Please enter your Scentice order reference number.');
      setOrderResult(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await verifyOrder(trimmed);
      setOrderResult(result);
    } catch (err) {
      setOrderResult(null);
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to verify order right now. Please try again shortly.');
      }
    } finally {
      setLoading(false);
    }
  };

  const statusMeta = orderResult
    ? getStatusPresentation(orderResult.status)
    : null;

  return (
    <section
      id="track-order"
      aria-labelledby="track-order-heading"
      className="bg-obsidian-bg py-20 lg:py-24"
    >
      <div className="mx-auto max-w-container px-5 md:px-8 lg:px-20">
        <div className="mx-auto max-w-3xl border border-white/15 bg-obsidian-surface p-6 sm:p-10 lg:p-12">
          <div className="text-center">
            <p className="eyebrow-label inline-flex items-center gap-2 text-gold-primary">
              <PackageSearch className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Order Dispatch Lookup</span>
            </p>
            <h2
              id="track-order-heading"
              className="section-heading mt-3 text-obsidian-text"
            >
              {title}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-obsidian-muted">
              {rawSubtitle}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="mt-8 flex flex-col gap-3 sm:flex-row"
            noValidate
          >
            <label htmlFor="storefront-order-ref" className="sr-only">
              Order Reference Number
            </label>
            <input
              id="storefront-order-ref"
              type="text"
              value={referenceInput}
              onChange={(event) => setReferenceInput(event.target.value)}
              placeholder={rawPlaceholder}
              autoComplete="off"
              spellCheck={false}
              className="h-12 flex-1 border border-white/20 bg-obsidian-bg px-4 font-mono text-sm uppercase tracking-[0.08em] text-obsidian-text placeholder:text-obsidian-muted/70 focus:border-gold-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 bg-gold-primary px-8 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-bg transition-colors hover:bg-gold-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <span>{buttonLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          {error ? (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 border border-red-500/35 bg-red-500/10 p-4 text-left"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-red-300">
                  Verification Notice
                </p>
                <p className="mt-1 text-sm text-red-200">{error}</p>
              </div>
            </div>
          ) : null}

          {orderResult && statusMeta ? (
            <div
              aria-live="polite"
              className="mt-8 border border-gold-primary/30 bg-obsidian-card p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <p className="eyebrow-label text-obsidian-muted">Order Reference</p>
                  <p className="mt-1 font-mono text-base font-semibold text-gold-primary">
                    {orderResult.order_ref}
                  </p>
                </div>

                <span
                  className={cn(
                    'rounded-pill border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em]',
                    statusMeta.badgeClasses
                  )}
                >
                  {statusMeta.label}
                </span>
              </div>

              {/* 4-Stage Visual Progression */}
              {statusMeta.isCancelled ? (
                <div className="mt-5 border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200">
                  This order has been cancelled. Contact WhatsApp concierge if you need
                  assistance.
                </div>
              ) : (
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-2">
                  {PROGRESSION_STEPS.map((step, index) => {
                    const reached = index <= statusMeta.stepIndex;
                    return (
                      <div key={step.key} className="space-y-2">
                        <div
                          className={cn(
                            'h-1 w-full rounded-pill transition-colors',
                            reached ? 'bg-gold-primary' : 'bg-white/15'
                          )}
                        />
                        <div className="flex items-center gap-1">
                          {reached ? (
                            <CheckCircle2
                              className="hidden h-3 w-3 shrink-0 text-gold-primary sm:inline"
                              aria-hidden="true"
                            />
                          ) : (
                            <Truck
                              className="hidden h-3 w-3 shrink-0 text-white/25 sm:inline"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className={cn(
                              'text-[10px] font-semibold uppercase tracking-[0.12em]',
                              reached ? 'text-obsidian-text' : 'text-obsidian-muted'
                            )}
                          >
                            {step.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Order Summary Grid */}
              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5 sm:grid-cols-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-obsidian-muted">
                    Payment
                  </p>
                  <p className="mt-1 text-sm font-medium text-obsidian-text">
                    {orderResult.payment_method}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-obsidian-muted">
                    Total Payable
                  </p>
                  <p className="mt-1 font-mono text-sm font-medium text-gold-primary">
                    {formatPKR(orderResult.total_payable)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-obsidian-muted">
                    Items
                  </p>
                  <p className="mt-1 font-mono text-sm text-obsidian-text">
                    {orderResult.items_count}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-obsidian-muted">
                    Placed On
                  </p>
                  <p className="mt-1 text-xs text-obsidian-text">
                    {formatOrderDate(orderResult.created_at)}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex justify-end border-t border-white/10 pt-4">
                <Link
                  to={`/track-order?ref=${encodeURIComponent(orderResult.order_ref)}`}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-primary hover:text-gold-hover"
                >
                  <span>Dedicated Tracking Page</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
