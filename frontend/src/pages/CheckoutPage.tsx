import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  Compass,
  Copy,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from '@/components/common/ToastViewport';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PAYMENT_CONFIG } from '@/config/payment';
import { MAX_CART_BOTTLES, useCart } from '@/context/CartContext';
import {
  ApiError,
  createOrder,
  fetchProvinces,
  safeUrl,
  validateCoupon,
} from '@/lib/api';
import { cn, formatPKR } from '@/lib/utils';
import type {
  OrderResponse,
  PaymentMethod,
  ProvinceCityMap,
} from '@/types/api';

const PAKISTANI_MOBILE_REGEX = /^03\d{9}$/;

interface PaymentMethodMeta {
  value: PaymentMethod;
  title: string;
  subtitle: string;
  badge: string;
  icon: typeof Truck;
}

const PAYMENT_METHODS: ReadonlyArray<PaymentMethodMeta> = [
  {
    value: 'COD',
    title: 'Cash on Delivery',
    subtitle: 'Pay in cash to our courier partner upon arrival.',
    badge: 'Nationwide',
    icon: Truck,
  },
  {
    value: 'EasyPaisa',
    title: 'EasyPaisa Mobile Wallet',
    subtitle: 'Transfer via EasyPaisa app and enter your TxID.',
    badge: 'TxID Required',
    icon: Smartphone,
  },
  {
    value: 'JazzCash',
    title: 'JazzCash Mobile Wallet',
    subtitle: 'Transfer via JazzCash app and enter your TxID.',
    badge: 'TxID Required',
    icon: Wallet,
  },
  {
    value: 'IBFT',
    title: 'Bank Transfer (IBFT)',
    subtitle: `Direct IBFT transfer to ${PAYMENT_CONFIG.bankName}.`,
    badge: 'Verified',
    icon: Building2,
  },
];

interface AppliedCouponState {
  code: string;
  discountAmount: number;
  message: string;
}

function normalizePakistaniPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0092') && digits.length >= 13) {
    return `0${digits.slice(4, 14)}`;
  }
  if (digits.startsWith('923') && digits.length >= 12) {
    return `0${digits.slice(2, 12)}`;
  }
  return digits.slice(0, 11);
}

export function CheckoutPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    items,
    totalBottles,
    subtotal,
    shippingFee,
    freeShippingThreshold,
    qualifiesForFreeShipping,
    clearCart,
    openDrawer,
  } = useCart();

  // Provinces & Cities state
  const [provinceMap, setProvinceMap] = useState<ProvinceCityMap>({});
  const [provincesLoading, setProvincesLoading] = useState(true);
  const [provincesError, setProvincesError] = useState<string | null>(null);

  // Form state
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [paymentTxid, setPaymentTxid] = useState('');

  // Promo code state
  const initialQueryCoupon = useMemo(
    () => (searchParams.get('coupon') || '').trim().toUpperCase(),
    [searchParams]
  );
  const [couponInput, setCouponInput] = useState(initialQueryCoupon);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponState | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const lastValidatedCouponKeyRef = useRef<string | null>(null);

  // Submission & Confirmation state
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderResponse | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadProvinces = useCallback(async () => {
    setProvincesLoading(true);
    setProvincesError(null);
    try {
      const data = await fetchProvinces();
      setProvinceMap(data);
      const keys = Object.keys(data);
      if (keys.length > 0) {
        setProvince((prev) => {
          const nextProv = prev && data[prev] ? prev : keys[0];
          const cities = data[nextProv] || [];
          setCity((prevCity) =>
            prevCity && cities.includes(prevCity) ? prevCity : cities[0] || ''
          );
          return nextProv;
        });
      }
    } catch (err) {
      setProvincesError(
        err instanceof ApiError
          ? err.message
          : 'Could not load Pakistani provinces and cities.'
      );
    } finally {
      setProvincesLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Checkout | SCENTICE Pakistan';
    loadProvinces();
  }, [loadProvinces]);

  // Hydrate initial ?coupon= query parameter once when subtotal > 0
  useEffect(() => {
    if (!initialQueryCoupon || subtotal <= 0 || appliedCoupon || confirmedOrder) {
      return;
    }

    const hydrationKey = `${initialQueryCoupon}:${subtotal}`;
    if (lastValidatedCouponKeyRef.current === hydrationKey) {
      return;
    }

    let active = true;
    setCouponLoading(true);
    validateCoupon({ code: initialQueryCoupon, subtotal })
      .then((res) => {
        if (!active) return;
        if (res.valid) {
          lastValidatedCouponKeyRef.current = `${res.code}:${subtotal}`;
          setAppliedCoupon({
            code: res.code,
            discountAmount: Number(res.discount_amount ?? 0),
            message: res.message,
          });
          setCouponInput(res.code);
          setCouponFeedback(null);
        } else {
          lastValidatedCouponKeyRef.current = hydrationKey;
          setCouponFeedback(res.message);
        }
      })
      .catch(() => {
        if (active) {
          setCouponFeedback('Unable to validate initial promo code.');
        }
      })
      .finally(() => {
        if (active) setCouponLoading(false);
      });

    return () => {
      active = false;
    };
    // Hydrate only from initial query string on mount/subtotal availability
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQueryCoupon, subtotal]);

  // Re-validate active coupon only when subtotal changes past the last validated pair
  useEffect(() => {
    if (!appliedCoupon || confirmedOrder) return;
    if (subtotal <= 0) {
      lastValidatedCouponKeyRef.current = null;
      setAppliedCoupon(null);
      return;
    }

    const validationKey = `${appliedCoupon.code}:${subtotal}`;
    if (lastValidatedCouponKeyRef.current === validationKey) {
      return;
    }

    let active = true;
    validateCoupon({ code: appliedCoupon.code, subtotal })
      .then((res) => {
        if (!active) return;
        if (res.valid) {
          lastValidatedCouponKeyRef.current = `${res.code}:${subtotal}`;
          setAppliedCoupon({
            code: res.code,
            discountAmount: Number(res.discount_amount ?? 0),
            message: res.message,
          });
          setCouponFeedback(null);
        } else {
          lastValidatedCouponKeyRef.current = null;
          setAppliedCoupon(null);
          setCouponFeedback(res.message);
        }
      })
      .catch(() => {
        // Retain state on transient failure
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal, appliedCoupon?.code]);

  const provinceNames = useMemo(() => Object.keys(provinceMap), [provinceMap]);
  const availableCities = useMemo(
    () => (province && provinceMap[province] ? provinceMap[province] : []),
    [province, provinceMap]
  );

  const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const estimatedTotal = Math.max(0, subtotal + shippingFee - discountAmount);

  const handleProvinceChange = (nextProvince: string) => {
    setProvince(nextProvince);
    const nextCities = provinceMap[nextProvince] || [];
    setCity(nextCities[0] || '');
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy.province;
      delete copy.city;
      return copy;
    });
  };

  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy.city;
      return copy;
    });
  };

  const handleCopy = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} copied to clipboard.`);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      toast.error('Clipboard access blocked. Please copy manually.');
    }
  };

  const handleApplyCoupon = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = couponInput.trim().toUpperCase();
    if (!cleaned || subtotal <= 0) return;

    setCouponLoading(true);
    setCouponFeedback(null);

    try {
      const res = await validateCoupon({ code: cleaned, subtotal });
      if (res.valid) {
        lastValidatedCouponKeyRef.current = `${res.code}:${subtotal}`;
        setAppliedCoupon({
          code: res.code,
          discountAmount: Number(res.discount_amount ?? 0),
          message: res.message,
        });
        setCouponInput(res.code);
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            next.set('coupon', res.code);
            return next;
          },
          { replace: true }
        );
        toast.success(res.message);
      } else {
        lastValidatedCouponKeyRef.current = null;
        setAppliedCoupon(null);
        setCouponFeedback(res.message || 'Invalid promo code.');
      }
    } catch (err) {
      lastValidatedCouponKeyRef.current = null;
      setAppliedCoupon(null);
      setCouponFeedback(
        err instanceof ApiError
          ? err.message
          : 'Unable to validate coupon right now.'
      );
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    lastValidatedCouponKeyRef.current = null;
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponFeedback(null);
    if (searchParams.has('coupon')) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete('coupon');
          return next;
        },
        { replace: true }
      );
    }
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedName = customerName.trim();
    const normalizedPhone = normalizePakistaniPhone(phone);
    const trimmedAddress = address.trim();
    const trimmedTxid = paymentTxid.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      errors.customer_name = 'Enter your full name (at least 2 characters).';
    }
    if (!PAKISTANI_MOBILE_REGEX.test(normalizedPhone)) {
      errors.phone =
        'Enter a valid 11-digit Pakistani mobile number starting with 03 (e.g., 03001234567).';
    }
    if (!province || !provinceMap[province]) {
      errors.province = 'Select your delivery province or territory.';
    }
    if (!city || !(provinceMap[province] || []).includes(city)) {
      errors.city = 'Select a valid city within the chosen province.';
    }
    if (trimmedAddress.length < 5 || trimmedAddress.length > 500) {
      errors.address =
        'Provide your complete street address (at least 5 characters).';
    }
    if (
      (paymentMethod === 'EasyPaisa' || paymentMethod === 'JazzCash') &&
      trimmedTxid.length === 0
    ) {
      errors.payment_txid = `Transaction ID (TxID) is required for ${paymentMethod} orders.`;
    }
    if (totalBottles < 1 || totalBottles > MAX_CART_BOTTLES) {
      errors.items = `Order volume must be between 1 and ${MAX_CART_BOTTLES} bottles.`;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmitOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    if (!validateForm()) {
      toast.error('Please review the highlighted delivery & payment fields.');
      return;
    }

    const normalizedPhone = normalizePakistaniPhone(phone);
    const trimmedTxid = paymentTxid.trim();

    setIsSubmitting(true);
    try {
      const response = await createOrder({
        customer_name: customerName.trim(),
        phone: normalizedPhone,
        province,
        city,
        address: address.trim(),
        payment_method: paymentMethod,
        payment_txid:
          paymentMethod === 'COD' ? null : trimmedTxid ? trimmedTxid : null,
        discount_code: appliedCoupon?.code ?? null,
        items: items.map((item) => ({
          perfume_id: item.id,
          qty: item.qty,
        })),
      });

      setConfirmedOrder(response);
      clearCart();
      toast.success(`Order ${response.order_ref} confirmed!`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Unable to complete your order right now. Please try again.';
      setSubmitError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappDigits = PAYMENT_CONFIG.supportWhatsapp.replace(/[^0-9]/g, '');
  const whatsappHref =
    safeUrl(`https://wa.me/${whatsappDigits}`, { fallback: '#' }) || '#';

  // -------------------------------------------------------------------------
  // State 1: Order Confirmation Dossier
  // -------------------------------------------------------------------------
  if (confirmedOrder) {
    return (
      <section className="surface-ivory min-h-[75vh] bg-ivory-bg px-5 py-16 text-ivory-ink md:px-8 lg:px-20">
        <div className="mx-auto max-w-3xl border border-ivory-border bg-ivory-elevated p-6 sm:p-12">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-border pb-6">
            <p className="eyebrow-label flex items-center gap-2 text-gold-ink">
              <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Order Confirmed</span>
            </p>
            <span className="rounded-pill border border-amber-700/30 bg-amber-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-800">
              {confirmedOrder.status.replace('_', ' ')}
            </span>
          </div>

          <h1 className="section-heading mt-6 text-ivory-ink">
            Thank You, {confirmedOrder.customer_name}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ivory-muted">
            {confirmedOrder.message}
          </p>

          {/* Highlighted Order Reference Card */}
          <div className="mt-8 border border-gold-accent/45 bg-ivory-surface p-6">
            <p className="eyebrow-label text-gold-ink">
              Official Order Reference
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
              <span className="font-mono text-2xl font-semibold tracking-wider text-ivory-ink sm:text-3xl">
                {confirmedOrder.order_ref}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  handleCopy(
                    'order-ref',
                    confirmedOrder.order_ref,
                    'Order Reference'
                  )
                }
                className="border-ivory-border bg-ivory-elevated text-ivory-ink hover:border-gold-ink hover:text-gold-ink"
              >
                {copiedKey === 'order-ref' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Reference</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Summary Breakdown */}
          <dl className="mt-6 grid grid-cols-2 gap-4 border border-ivory-border bg-ivory-bg p-5 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                Payment Method
              </dt>
              <dd className="mt-1 font-medium text-ivory-ink">
                {confirmedOrder.payment_method}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                Line Items
              </dt>
              <dd className="mt-1 font-mono text-ivory-ink">
                {confirmedOrder.items_count}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                Discount Saved
              </dt>
              <dd className="mt-1 font-mono text-emerald-700">
                {formatPKR(confirmedOrder.discount_amount)}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                Total Payable
              </dt>
              <dd className="mt-1 font-mono font-semibold text-gold-ink">
                {formatPKR(confirmedOrder.total_payable)}
              </dd>
            </div>
          </dl>

          {/* Concierge Verification Note */}
          <div className="mt-6 flex items-start gap-3 border border-ivory-border bg-ivory-surface/70 p-4 text-xs leading-relaxed text-ivory-muted">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink"
              aria-hidden="true"
            />
            <p>
              {confirmedOrder.payment_method === 'COD'
                ? `Our dispatch team verifies Cash on Delivery requests via call or WhatsApp (${PAYMENT_CONFIG.supportPhone}) prior to courier handoff.`
                : `Our finance desk is verifying your ${confirmedOrder.payment_method} transfer reference. Major cities (Lahore, Karachi, Islamabad) deliver in 2–4 working days.`}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-ivory-border pt-6">
            <Link
              to={`/track-order?ref=${encodeURIComponent(confirmedOrder.order_ref)}`}
              className="inline-flex items-center gap-2 bg-ivory-ink px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-ivory-bg transition-colors hover:bg-gold-ink"
            >
              <span>Track Order</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Link
              to="/collections"
              className="inline-flex items-center gap-2 border border-ivory-border bg-ivory-elevated px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-ivory-ink transition-colors hover:border-gold-ink hover:text-gold-ink"
            >
              <Compass className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
              <span>Continue Shopping</span>
            </Link>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 border border-ivory-border px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-ivory-muted transition-colors hover:border-gold-ink hover:text-gold-ink"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>WhatsApp Support</span>
            </a>
          </div>
        </div>
      </section>
    );
  }

  // -------------------------------------------------------------------------
  // State 2: Empty Cart Guard
  // -------------------------------------------------------------------------
  if (items.length === 0) {
    return (
      <section className="surface-ivory flex min-h-[75vh] items-center justify-center bg-ivory-bg px-5 py-16 text-ivory-ink md:px-8">
        <div className="w-full max-w-xl border border-ivory-border bg-ivory-elevated p-8 text-center sm:p-12">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center border border-gold-accent/40 bg-ivory-surface">
            <ShoppingBag className="h-6 w-6 text-gold-ink" aria-hidden="true" />
          </div>
          <p className="eyebrow-label text-gold-ink">Scentice Checkout</p>
          <h1 className="section-heading mt-3 text-ivory-ink">
            Your Fragrance Bag Is Empty
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ivory-muted">
            Select at least one 50ml creation from our collection or complete our
            4-step Scent Finder diagnostic before proceeding to dispatch.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to="/collections"
              className="inline-flex items-center gap-2 bg-ivory-ink px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-ivory-bg transition-colors hover:bg-gold-ink"
            >
              <span>Explore Catalog</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/quiz"
              className="inline-flex items-center gap-2 border border-ivory-border bg-ivory-surface px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-ivory-ink transition-colors hover:border-gold-ink hover:text-gold-ink"
            >
              <Sparkles className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
              <span>Take Scent Quiz</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  // -------------------------------------------------------------------------
  // State 3: Main Pakistani Localized Checkout
  // -------------------------------------------------------------------------
  return (
    <section className="surface-ivory min-h-[75vh] bg-ivory-bg px-5 py-12 text-ivory-ink md:px-8 lg:px-20 lg:py-16">
      <div className="mx-auto max-w-container">
        {/* Page Header & Breadcrumb */}
        <div className="border-b border-ivory-border pb-6">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-ivory-muted"
          >
            <Link to="/" className="hover:text-gold-ink">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <Link to="/collections" className="hover:text-gold-ink">
              Catalog
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-ivory-ink">Checkout</span>
          </nav>

          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow-label text-gold-ink">
                Nationwide Pakistan Dispatch
              </p>
              <h1 className="section-heading mt-1 text-ivory-ink">
                Complete Your Order
              </h1>
            </div>
            <button
              type="button"
              onClick={openDrawer}
              className="border border-ivory-border bg-ivory-elevated px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink transition-colors hover:border-gold-ink hover:text-gold-ink"
            >
              Edit Bag ({totalBottles}/{MAX_CART_BOTTLES})
            </button>
          </div>
        </div>

        {/* Two-Column Checkout Grid */}
        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[1.3fr_0.9fr] lg:items-start">
          {/* Left Column: Delivery & Payment Form */}
          <form
            onSubmit={handleSubmitOrder}
            noValidate
            className="min-w-0 space-y-8 border border-ivory-border bg-ivory-elevated p-6 sm:p-8"
          >
            {submitError ? (
              <div
                role="alert"
                className="flex items-start gap-3 border border-red-700/35 bg-red-50 p-4 text-xs leading-relaxed text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold uppercase tracking-[0.14em]">
                    Order Could Not Be Placed
                  </p>
                  <p className="mt-1">{submitError}</p>
                </div>
              </div>
            ) : null}

            {/* Step 1: Contact & Delivery */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ivory-border pb-3">
                <h2 className="font-serif text-2xl font-normal text-ivory-ink">
                  1. Contact &amp; Delivery Address
                </h2>
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                  <Lock className="h-3 w-3 text-gold-ink" aria-hidden="true" />
                  <span>AES-256 Encrypted</span>
                </span>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                {/* Customer Name */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="checkout-name"
                    className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
                  >
                    Full Name <span className="text-red-700">*</span>
                  </label>
                  <Input
                    id="checkout-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    autoComplete="name"
                    placeholder="e.g., Hamza Siddiqui"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (fieldErrors.customer_name) {
                        setFieldErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.customer_name;
                          return copy;
                        });
                      }
                    }}
                    className="bg-ivory-elevated text-ivory-ink placeholder:text-ivory-muted/70"
                  />
                  {fieldErrors.customer_name ? (
                    <p className="mt-1.5 text-xs text-red-700">
                      {fieldErrors.customer_name}
                    </p>
                  ) : null}
                </div>

                {/* Pakistani Mobile */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="checkout-phone"
                    className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
                  >
                    Pakistani Mobile Number <span className="text-red-700">*</span>
                  </label>
                  <Input
                    id="checkout-phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    maxLength={14}
                    autoComplete="tel-national"
                    placeholder="03XXXXXXXXX (e.g., 03001234567)"
                    value={phone}
                    onChange={(e) => {
                      const next = normalizePakistaniPhone(e.target.value);
                      setPhone(next);
                      if (fieldErrors.phone) {
                        setFieldErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.phone;
                          return copy;
                        });
                      }
                    }}
                    className="bg-ivory-elevated font-mono text-ivory-ink placeholder:font-sans placeholder:text-ivory-muted/70"
                  />
                  <p className="mt-1 text-[11px] text-ivory-muted">
                    11 digits starting with <code className="font-mono">03</code>{' '}
                    (used by courier &amp; dispatch verification).
                  </p>
                  {fieldErrors.phone ? (
                    <p className="mt-1 text-xs text-red-700">{fieldErrors.phone}</p>
                  ) : null}
                </div>

                {/* Province Dropdown */}
                <div>
                  <label
                    htmlFor="checkout-province"
                    className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
                  >
                    Province / Territory <span className="text-red-700">*</span>
                  </label>
                  {provincesError ? (
                    <div className="border border-red-700/30 bg-red-50 p-3 text-xs text-red-800">
                      <p>{provincesError}</p>
                      <button
                        type="button"
                        onClick={loadProvinces}
                        className="mt-1 font-semibold underline"
                      >
                        Retry loading provinces
                      </button>
                    </div>
                  ) : (
                    <Select
                      value={province}
                      onValueChange={handleProvinceChange}
                      disabled={provincesLoading || provinceNames.length === 0}
                    >
                      <SelectTrigger
                        id="checkout-province"
                        className="bg-ivory-elevated text-ivory-ink"
                      >
                        <SelectValue
                          placeholder={
                            provincesLoading ? 'Loading provinces...' : 'Select Province'
                          }
                        />
                      </SelectTrigger>
                      <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
                        {provinceNames.map((prov) => (
                          <SelectItem key={prov} value={prov}>
                            {prov}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {fieldErrors.province ? (
                    <p className="mt-1.5 text-xs text-red-700">
                      {fieldErrors.province}
                    </p>
                  ) : null}
                </div>

                {/* Cascading City Dropdown */}
                <div>
                  <label
                    htmlFor="checkout-city"
                    className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
                  >
                    City <span className="text-red-700">*</span>
                  </label>
                  <Select
                    value={city}
                    onValueChange={handleCityChange}
                    disabled={provincesLoading || availableCities.length === 0}
                  >
                    <SelectTrigger
                      id="checkout-city"
                      className="bg-ivory-elevated text-ivory-ink"
                    >
                      <SelectValue
                        placeholder={
                          availableCities.length === 0
                            ? 'Select province first'
                            : 'Select City'
                        }
                      />
                    </SelectTrigger>
                    <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
                      {availableCities.map((cityName) => (
                        <SelectItem key={cityName} value={cityName}>
                          {cityName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldErrors.city ? (
                    <p className="mt-1.5 text-xs text-red-700">{fieldErrors.city}</p>
                  ) : null}
                </div>

                {/* Complete Street Address */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="checkout-address"
                    className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
                  >
                    Complete Street Address <span className="text-red-700">*</span>
                  </label>
                  <textarea
                    id="checkout-address"
                    required
                    minLength={5}
                    maxLength={500}
                    rows={3}
                    autoComplete="street-address"
                    placeholder="House / Flat No., Street, Sector / Phase / Block, Nearby Landmark"
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      if (fieldErrors.address) {
                        setFieldErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.address;
                          return copy;
                        });
                      }
                    }}
                    className="flex w-full rounded-none border border-ivory-border bg-ivory-elevated px-3.5 py-2.5 text-sm text-ivory-ink placeholder:text-ivory-muted/70 focus:border-gold-ink focus:outline-none focus:ring-1 focus:ring-gold-ink"
                  />
                  {fieldErrors.address ? (
                    <p className="mt-1.5 text-xs text-red-700">
                      {fieldErrors.address}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Step 2: Payment Method */}
            <div>
              <div className="border-b border-ivory-border pb-3">
                <h2 className="font-serif text-2xl font-normal text-ivory-ink">
                  2. Payment Method
                </h2>
                <p className="mt-1 text-xs text-ivory-muted">
                  Choose Cash on Delivery or prepay via Pakistani digital wallets
                  or IBFT.
                </p>
              </div>

              <div
                role="radiogroup"
                aria-label="Payment Method"
                className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                {PAYMENT_METHODS.map((method) => {
                  const Icon = method.icon;
                  const isSelected = paymentMethod === method.value;

                  return (
                    <label
                      key={method.value}
                      className={cn(
                        'flex cursor-pointer flex-col justify-between border p-4 transition-colors',
                        isSelected
                          ? 'border-gold-ink bg-ivory-surface'
                          : 'border-ivory-border bg-ivory-bg/60 hover:border-gold-accent/60'
                      )}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        value={method.value}
                        checked={isSelected}
                        onChange={() => {
                          setPaymentMethod(method.value);
                          if (method.value === 'COD') {
                            setPaymentTxid('');
                          }
                          setFieldErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.payment_txid;
                            return copy;
                          });
                        }}
                        className="sr-only"
                      />
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              'flex h-4 w-4 shrink-0 items-center justify-center border',
                              isSelected
                                ? 'border-gold-ink bg-gold-ink text-white'
                                : 'border-ivory-muted/50 bg-ivory-elevated'
                            )}
                          >
                            {isSelected ? (
                              <Check className="h-3 w-3" aria-hidden="true" />
                            ) : null}
                          </span>
                          <Icon className="h-4 w-4 text-gold-ink" aria-hidden="true" />
                          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ivory-ink">
                            {method.title}
                          </span>
                        </div>
                        <span className="rounded-pill border border-ivory-border bg-ivory-elevated px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-gold-ink">
                          {method.badge}
                        </span>
                      </div>
                      <p className="mt-2 pl-6 text-xs leading-relaxed text-ivory-muted">
                        {method.subtitle}
                      </p>
                    </label>
                  );
                })}
              </div>

              {/* Payment Instructions & Conditional TxID Panel */}
              {paymentMethod === 'COD' ? (
                <div className="mt-4 border border-ivory-border bg-ivory-surface/70 p-4 text-xs leading-relaxed text-ivory-muted">
                  <strong className="font-semibold text-ivory-ink">
                    Cash on Delivery Protocol:
                  </strong>{' '}
                  No advance payment required. Keep exact PKR change ready upon
                  courier arrival; a verification call or WhatsApp message may
                  precede dispatch.
                </div>
              ) : null}

              {paymentMethod === 'EasyPaisa' || paymentMethod === 'JazzCash' ? (
                <div className="mt-4 space-y-4 border border-gold-accent/45 bg-ivory-surface p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="eyebrow-label text-gold-ink">
                        {paymentMethod} Wallet Instructions
                      </p>
                      <p className="mt-1 text-xs text-ivory-muted">
                        Send{' '}
                        <strong className="font-mono text-ivory-ink">
                          {formatPKR(estimatedTotal)}
                        </strong>{' '}
                        to the official {paymentMethod} account below, then enter your
                        Transaction ID (TxID).
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 border border-ivory-border bg-ivory-elevated p-4 text-xs sm:grid-cols-2">
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-ivory-muted">
                        Account Name
                      </span>
                      <span className="mt-1 block font-medium text-ivory-ink">
                        {PAYMENT_CONFIG.walletAccountName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-ivory-muted">
                          Mobile Wallet Number
                        </span>
                        <span className="mt-1 block font-mono text-sm font-semibold text-ivory-ink">
                          {PAYMENT_CONFIG.walletNumber}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleCopy(
                            'wallet-num',
                            PAYMENT_CONFIG.walletNumber,
                            'Wallet Number'
                          )
                        }
                        className="h-8 border-ivory-border bg-ivory-bg px-3 text-[10px] text-ivory-ink hover:border-gold-ink hover:text-gold-ink"
                      >
                        {copiedKey === 'wallet-num' ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-txid"
                      className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
                    >
                      {paymentMethod} Transaction ID (TxID){' '}
                      <span className="text-red-700">*</span>
                    </label>
                    <Input
                      id="checkout-txid"
                      type="text"
                      required
                      maxLength={100}
                      placeholder="e.g., EP-4920193847 or TID 109482716"
                      value={paymentTxid}
                      onChange={(e) => {
                        setPaymentTxid(e.target.value);
                        if (fieldErrors.payment_txid) {
                          setFieldErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.payment_txid;
                            return copy;
                          });
                        }
                      }}
                      className="bg-ivory-elevated font-mono text-ivory-ink placeholder:font-sans placeholder:text-ivory-muted/70"
                    />
                    {fieldErrors.payment_txid ? (
                      <p className="mt-1.5 text-xs text-red-700">
                        {fieldErrors.payment_txid}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {paymentMethod === 'IBFT' ? (
                <div className="mt-4 space-y-4 border border-gold-accent/45 bg-ivory-surface p-5">
                  <div>
                    <p className="eyebrow-label text-gold-ink">
                      Bank Transfer (IBFT) Coordinates
                    </p>
                    <p className="mt-1 text-xs text-ivory-muted">
                      Transfer{' '}
                      <strong className="font-mono text-ivory-ink">
                        {formatPKR(estimatedTotal)}
                      </strong>{' '}
                      via IBFT or Raast using the bank details below.
                    </p>
                  </div>

                  <div className="space-y-3 border border-ivory-border bg-ivory-elevated p-4 text-xs">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-ivory-muted">
                          Bank Name
                        </span>
                        <span className="mt-1 block font-medium text-ivory-ink">
                          {PAYMENT_CONFIG.bankName}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-ivory-muted">
                          Account Title
                        </span>
                        <span className="mt-1 block font-medium text-ivory-ink">
                          {PAYMENT_CONFIG.bankAccountTitle}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ivory-border pt-3">
                      <div className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-ivory-muted">
                          IBAN Number
                        </span>
                        <span className="mt-1 block break-all font-mono text-sm font-semibold text-ivory-ink">
                          {PAYMENT_CONFIG.bankIban}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleCopy('bank-iban', PAYMENT_CONFIG.bankIban, 'IBAN')
                        }
                        className="h-8 border-ivory-border bg-ivory-bg px-3 text-[10px] text-ivory-ink hover:border-gold-ink hover:text-gold-ink"
                      >
                        {copiedKey === 'bank-iban' ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>Copy IBAN</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-ibft-ref"
                      className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
                    >
                      Transfer Reference / Stan ID (Optional — Recommended)
                    </label>
                    <Input
                      id="checkout-ibft-ref"
                      type="text"
                      maxLength={100}
                      placeholder="e.g., IBFT reference or sender bank name"
                      value={paymentTxid}
                      onChange={(e) => setPaymentTxid(e.target.value)}
                      className="bg-ivory-elevated font-mono text-ivory-ink placeholder:font-sans placeholder:text-ivory-muted/70"
                    />
                  </div>
                </div>
              ) : null}
            </div>

            {fieldErrors.items ? (
              <p className="text-xs text-red-700">{fieldErrors.items}</p>
            ) : null}

            <div className="border-t border-ivory-border pt-6">
              <button
                type="submit"
                disabled={isSubmitting || provincesLoading || totalBottles > MAX_CART_BOTTLES}
                className="flex w-full items-center justify-center gap-2 bg-ivory-ink px-6 py-4 text-xs font-semibold uppercase tracking-[0.2em] text-ivory-bg transition-colors hover:bg-gold-ink disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Confirming Order...</span>
                  </>
                ) : (
                  <>
                    <span>Place Order &bull; {formatPKR(estimatedTotal)}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Right Column: Order Summary & Promo Code */}
          <aside className="min-w-0 space-y-6 border border-ivory-border bg-ivory-elevated p-6 sm:p-8 lg:sticky lg:top-28">
            <div className="flex items-center justify-between border-b border-ivory-border pb-4">
              <h2 className="font-serif text-2xl font-normal text-ivory-ink">
                Order Summary
              </h2>
              <span className="font-mono text-xs text-ivory-muted">
                {totalBottles}/{MAX_CART_BOTTLES} bottles
              </span>
            </div>

            {/* Line Items */}
            <ul className="divide-y divide-ivory-border">
              {items.map((item) => {
                const thumb =
                  safeUrl(item.image, {
                    fallback: '/static/images/aura_oud.png',
                  }) || '/static/images/aura_oud.png';

                return (
                  <li key={item.id} className="flex items-center gap-3.5 py-3.5 first:pt-0">
                    <div className="h-16 w-14 shrink-0 overflow-hidden border border-ivory-border bg-ivory-surface">
                      <img
                        src={thumb}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-serif text-base text-ivory-ink">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-ivory-muted">
                        {item.intensity || 'Eau de Parfum'} &bull; 50ml &times;{' '}
                        <span className="font-mono text-ivory-ink">{item.qty}</span>
                      </p>
                    </div>
                    <span className="font-mono text-xs font-medium text-ivory-ink">
                      {formatPKR(item.price * item.qty)}
                    </span>
                  </li>
                );
              })}
            </ul>

            {/* Promo Code Form */}
            <div className="border-t border-ivory-border pt-5">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink">
                Promo Code
              </p>

              {appliedCoupon ? (
                <div className="flex items-center justify-between gap-2 border border-emerald-700/35 bg-emerald-50 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-mono font-semibold text-emerald-800">
                      {appliedCoupon.code}
                    </p>
                    <p className="text-[11px] text-emerald-700">
                      {appliedCoupon.message}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    aria-label="Remove applied promo code"
                    className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ivory-muted hover:text-ivory-ink"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <label htmlFor="checkout-coupon" className="sr-only">
                    Promo code
                  </label>
                  <div className="relative flex-1">
                    <Tag
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ivory-muted"
                      aria-hidden="true"
                    />
                    <Input
                      id="checkout-coupon"
                      type="text"
                      maxLength={50}
                      placeholder="Enter code"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        if (couponFeedback) setCouponFeedback(null);
                      }}
                      className="h-10 bg-ivory-elevated pl-9 font-mono text-xs uppercase tracking-wider text-ivory-ink placeholder:font-sans placeholder:normal-case placeholder:tracking-normal"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={couponLoading || !couponInput.trim()}
                    className="h-10 border-ivory-border bg-ivory-surface px-4 text-[11px] text-ivory-ink hover:border-gold-ink hover:text-gold-ink"
                  >
                    {couponLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      'Apply'
                    )}
                  </Button>
                </form>
              )}

              {couponFeedback ? (
                <p role="alert" className="mt-2 text-xs text-red-700">
                  {couponFeedback}
                </p>
              ) : null}
            </div>

            {/* Pricing Breakdown */}
            <div className="space-y-2.5 border-t border-ivory-border pt-5 text-xs">
              <div className="flex items-center justify-between text-ivory-muted">
                <span>Subtotal</span>
                <span className="font-mono text-ivory-ink">
                  {formatPKR(subtotal)}
                </span>
              </div>

              {appliedCoupon && discountAmount > 0 ? (
                <div className="flex items-center justify-between text-emerald-700">
                  <span>Discount ({appliedCoupon.code})</span>
                  <span className="font-mono">-{formatPKR(discountAmount)}</span>
                </div>
              ) : null}

              <div className="flex items-center justify-between text-ivory-muted">
                <span>
                  Shipping{' '}
                  <span className="text-[10px]">
                    (Free above {formatPKR(freeShippingThreshold)})
                  </span>
                </span>
                <span
                  className={cn(
                    'font-mono',
                    qualifiesForFreeShipping ? 'text-emerald-700' : 'text-ivory-ink'
                  )}
                >
                  {qualifiesForFreeShipping ? 'FREE' : formatPKR(shippingFee)}
                </span>
              </div>

              <div className="flex items-center justify-between border-t border-ivory-border pt-3 text-sm font-semibold text-ivory-ink">
                <span className="text-xs uppercase tracking-[0.16em]">
                  Estimated Total
                </span>
                <span className="font-mono text-lg text-gold-ink">
                  {formatPKR(estimatedTotal)}
                </span>
              </div>
            </div>

            <p className="border-t border-ivory-border pt-4 text-[11px] leading-relaxed text-ivory-muted">
              Final pricing, bottle stock, and promo eligibility are
              authoritatively verified by the Scentice server upon order submission.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}

export default CheckoutPage;
