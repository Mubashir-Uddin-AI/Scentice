import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageCircle,
  PackageSearch,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { PAYMENT_CONFIG } from '@/config/payment';
import { ApiError, safeUrl, verifyOrder } from '@/lib/api';
import { cn, formatOrderDate, formatPKR } from '@/lib/utils';
import type { OrderVerifyResponse } from '@/types/api';

const TIMELINE_STEPS = [
  {
    key: 'Pending_Verify',
    label: 'Pending Verification',
    shortLabel: 'Pending Verify',
    detail: 'Order received and queued for payment / confirmation review.',
  },
  {
    key: 'Verified',
    label: 'Verified',
    shortLabel: 'Verified',
    detail: 'Order confirmed and scheduled for artisan packing.',
  },
  {
    key: 'Shipped',
    label: 'Shipped',
    shortLabel: 'Shipped',
    detail: 'Dispatched with nationwide courier partner.',
  },
  {
    key: 'Delivered',
    label: 'Delivered',
    shortLabel: 'Delivered',
    detail: 'Received at destination address.',
  },
] as const;

interface StatusMeta {
  label: string;
  badgeClasses: string;
  stepIndex: number;
  isCancelled: boolean;
}

function getStatusMeta(status: string): StatusMeta {
  switch (status) {
    case 'Pending_Verify':
      return {
        label: 'Pending Verification',
        badgeClasses: 'border-amber-700/30 bg-amber-500/10 text-amber-800',
        stepIndex: 0,
        isCancelled: false,
      };
    case 'Verified':
      return {
        label: 'Verified',
        badgeClasses: 'border-gold-ink/40 bg-gold-primary/15 text-gold-ink',
        stepIndex: 1,
        isCancelled: false,
      };
    case 'Shipped':
      return {
        label: 'Shipped',
        badgeClasses: 'border-blue-700/30 bg-blue-500/10 text-blue-800',
        stepIndex: 2,
        isCancelled: false,
      };
    case 'Delivered':
      return {
        label: 'Delivered',
        badgeClasses: 'border-emerald-700/30 bg-emerald-500/10 text-emerald-800',
        stepIndex: 3,
        isCancelled: false,
      };
    case 'Cancelled':
      return {
        label: 'Cancelled',
        badgeClasses: 'border-red-700/35 bg-red-500/10 text-red-800',
        stepIndex: -1,
        isCancelled: true,
      };
    default:
      return {
        label: status.replace(/_/g, ' '),
        badgeClasses: 'border-ivory-border bg-ivory-surface text-ivory-ink',
        stepIndex: 0,
        isCancelled: false,
      };
  }
}

export function TrackOrderPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRef = searchParams.get('ref')?.trim() ?? '';

  const [referenceInput, setReferenceInput] = useState(initialRef);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderResult, setOrderResult] = useState<OrderVerifyResponse | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const runLookup = useCallback(async (rawRef: string) => {
    const trimmed = rawRef.trim().toUpperCase();
    if (!trimmed) {
      setError('Please enter your Scentice order reference number.');
      setOrderResult(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await verifyOrder(trimmed);
      setOrderResult(data);
    } catch (err) {
      setOrderResult(null);
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setError(
            'Too many tracking requests in a short window. Please wait a moment and try again.'
          );
        } else {
          setError(err.message);
        }
      } else {
        setError(
          'Unable to verify your order right now. Please check your connection and try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Track Order | SCENTICE';
  }, []);

  useEffect(() => {
    const paramRef = searchParams.get('ref')?.trim() ?? '';
    if (paramRef) {
      setReferenceInput(paramRef);
      void runLookup(paramRef);
    }
  }, [searchParams, runLookup]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = referenceInput.trim().toUpperCase();
    if (!trimmed) {
      setError('Please enter your Scentice order reference number.');
      setOrderResult(null);
      return;
    }
    setReferenceInput(trimmed);
    const currentParam = searchParams.get('ref')?.trim().toUpperCase() ?? '';
    if (currentParam === trimmed) {
      void runLookup(trimmed);
    } else {
      setSearchParams({ ref: trimmed }, { replace: true });
    }
  };

  const handleCopyRef = async (orderRef: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(orderRef);
        setCopiedRef(true);
        window.setTimeout(() => setCopiedRef(false), 2000);
      }
    } catch {
      // Clipboard API unavailable in non-secure context
    }
  };

  const statusMeta = orderResult ? getStatusMeta(orderResult.status) : null;
  const whatsappDigits = PAYMENT_CONFIG.supportWhatsapp.replace(/[^0-9]/g, '');
  const whatsappMessage = orderResult
    ? `?text=${encodeURIComponent(
        `Assalam-o-Alaikum Scentice Concierge, I am checking on order ${orderResult.order_ref}.`
      )}`
    : '';
  const whatsappHref =
    safeUrl(`https://wa.me/${whatsappDigits}${whatsappMessage}`, {
      fallback: '#',
    }) || '#';

  return (
    <div className="surface-ivory min-h-[75vh] bg-ivory-bg text-ivory-ink">
      <div className="mx-auto max-w-container px-5 py-12 md:px-8 lg:px-20 lg:py-20">
        {/* Header */}
        <div className="mx-auto max-w-3xl text-center">
          <p className="eyebrow-label inline-flex items-center gap-2 text-gold-ink">
            <PackageSearch className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nationwide Order Verification</span>
          </p>
          <h1 className="section-heading mt-3 text-ivory-ink">
            Track Your Order
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ivory-muted sm:text-base">
            Enter your Scentice reference code (e.g.{' '}
            <span className="font-mono text-ivory-ink">SCT-KHI-4F2A9B7C1E</span> or{' '}
            <span className="font-mono text-ivory-ink">ORD-...</span>) to inspect
            payment verification and courier dispatch status.
          </p>
        </div>

        {/* Lookup Card */}
        <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-ivory-border bg-ivory-elevated p-6 sm:p-10">
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-3 sm:flex-row"
            noValidate
          >
            <label htmlFor="track-order-reference" className="sr-only">
              Order Reference Number
            </label>
            <input
              id="track-order-reference"
              type="text"
              value={referenceInput}
              onChange={(event) => setReferenceInput(event.target.value)}
              placeholder="SCT-KHI-XXXXXXXXXX"
              autoComplete="off"
              spellCheck={false}
              className="h-12 flex-1 rounded-lg border border-ivory-border bg-ivory-bg px-4 font-mono text-sm uppercase tracking-[0.08em] text-ivory-ink placeholder:text-ivory-muted/70 focus:border-gold-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-ivory-ink px-8 text-xs font-semibold uppercase tracking-[0.18em] text-ivory-bg transition-colors hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Checking...</span>
                </>
              ) : (
                <>
                  <span>Verify Status</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          {/* Error State */}
          {error ? (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 rounded-xl border border-red-700/30 bg-red-500/5 p-4 text-left"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-status-error"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-status-error">
                  Lookup Unsuccessful
                </p>
                <p className="mt-1 text-sm text-ivory-ink">{error}</p>
              </div>
            </div>
          ) : null}

          {/* Result Card */}
          {orderResult && statusMeta ? (
            <div
              aria-live="polite"
              className="mt-8 rounded-2xl border border-ivory-border bg-ivory-surface p-6 sm:p-8"
            >
              {/* Top Reference & Status Badge */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ivory-border pb-5">
                <div>
                  <p className="eyebrow-label text-ivory-muted">Order Reference</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-lg font-semibold tracking-wider text-ivory-ink sm:text-xl">
                      {orderResult.order_ref}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyRef(orderResult.order_ref)}
                      aria-label="Copy order reference"
                      className="inline-flex items-center gap-1 rounded-lg border border-ivory-border bg-ivory-elevated px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ivory-muted transition-colors hover:border-gold-accent hover:text-gold-ink"
                    >
                      {copiedRef ? (
                        <>
                          <Check className="h-3 w-3 text-status-success" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <span
                  className={cn(
                    'rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em]',
                    statusMeta.badgeClasses
                  )}
                >
                  {statusMeta.label}
                </span>
              </div>

              {/* Progression Timeline or Cancelled Banner */}
              {statusMeta.isCancelled ? (
                <div
                  role="status"
                  className="mt-6 flex items-start gap-3 rounded-xl border border-red-700/35 bg-red-500/10 p-5"
                >
                  <ShieldAlert
                    className="mt-0.5 h-5 w-5 shrink-0 text-status-error"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-status-error">
                      Order Cancelled
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-ivory-ink">
                      This order has been marked as cancelled and will not be
                      dispatched. If you believe this is an error or placed a digital
                      transfer, please contact our WhatsApp concierge with your
                      reference number.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-7" aria-label="Order progression timeline">
                  <ol className="grid grid-cols-1 gap-4 sm:grid-cols-4 sm:gap-3">
                    {TIMELINE_STEPS.map((step, index) => {
                      const reached = index <= statusMeta.stepIndex;
                      const isCurrent = index === statusMeta.stepIndex;

                      return (
                        <li
                          key={step.key}
                          className={cn(
                            'relative flex flex-col justify-between rounded-xl border p-3.5 transition-colors',
                            isCurrent
                              ? 'border-gold-accent bg-ivory-elevated'
                              : reached
                                ? 'border-ivory-border bg-ivory-elevated/80'
                                : 'border-ivory-border/70 bg-ivory-bg/60 opacity-65'
                          )}
                        >
                          <div className="mb-2.5 flex items-center justify-between gap-2">
                            <span
                              className={cn(
                                'font-mono text-[11px] font-semibold',
                                reached ? 'text-gold-ink' : 'text-ivory-muted'
                              )}
                            >
                              0{index + 1}
                            </span>
                            {reached ? (
                              <CheckCircle2
                                className={cn(
                                  'h-4 w-4',
                                  isCurrent ? 'text-gold-ink' : 'text-status-success'
                                )}
                                aria-hidden="true"
                              />
                            ) : (
                              <Truck
                                className="h-4 w-4 text-ivory-muted/50"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ivory-ink">
                              {step.label}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-ivory-muted">
                              {step.detail}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {/* Order Summary Metrics */}
              <div className="mt-7 grid grid-cols-2 gap-4 border-t border-ivory-border pt-6 sm:grid-cols-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                    Payment Method
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ivory-ink">
                    {orderResult.payment_method === 'WHATSAPP_ONLINE'
                      ? 'Online Payment (WhatsApp)'
                      : orderResult.payment_method}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                    Total Payable
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold text-gold-ink">
                    {formatPKR(orderResult.total_payable)}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                    Line Items
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold text-ivory-ink">
                    {orderResult.items_count}{' '}
                    {orderResult.items_count === 1 ? 'Creation' : 'Creations'}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                    Placed On
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-ivory-ink">
                    {formatOrderDate(orderResult.created_at)}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {/* Concierge WhatsApp CTA & Contact Cross-Link */}
          <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-ivory-border pt-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ivory-ink">
                Need Dispatch Assistance?
              </p>
              <p className="mt-1 text-xs text-ivory-muted">
                Reach our concierge desk at{' '}
                <span className="font-mono text-ivory-ink">
                  {PAYMENT_CONFIG.supportPhone}
                </span>{' '}
                for courier updates.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-gold-accent bg-ivory-surface px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-ink transition-colors hover:bg-gold-primary hover:text-obsidian-bg"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>WhatsApp Concierge</span>
              </a>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-lg border border-ivory-border bg-ivory-bg px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink transition-colors hover:border-gold-accent hover:text-gold-ink"
              >
                <span>Contact Concierge</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TrackOrderPage;
