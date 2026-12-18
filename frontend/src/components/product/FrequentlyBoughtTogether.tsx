import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ShoppingCart, Truck } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { fetchRelatedPerfumes, safeUrl } from '@/lib/api';
import { cn, formatPKR } from '@/lib/utils';
import type { PerfumeResponse } from '@/types/api';

const FALLBACK_IMAGE = '/static/images/aura_oud.png';

export interface FrequentlyBoughtTogetherProps {
  currentPerfume: PerfumeResponse;
  relatedPerfumes?: PerfumeResponse[];
  isLoading?: boolean;
  className?: string;
}

export function FrequentlyBoughtTogether({
  currentPerfume,
  relatedPerfumes,
  isLoading: externalLoading,
  className,
}: FrequentlyBoughtTogetherProps) {
  const { addMultipleItems, freeShippingThreshold } = useCart();
  const [fetchedRelated, setFetchedRelated] = useState<PerfumeResponse[]>([]);
  const [internalLoading, setInternalLoading] = useState(false);

  const shouldSelfFetch = relatedPerfumes === undefined;

  useEffect(() => {
    if (!shouldSelfFetch) return;
    let active = true;
    setInternalLoading(true);
    fetchRelatedPerfumes(currentPerfume.id)
      .then((items) => {
        if (active) {
          setFetchedRelated(Array.isArray(items) ? items : []);
        }
      })
      .catch(() => {
        if (active) {
          setFetchedRelated([]);
        }
      })
      .finally(() => {
        if (active) {
          setInternalLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [currentPerfume.id, shouldSelfFetch]);

  const candidates = relatedPerfumes ?? fetchedRelated;
  const isLoading = Boolean(externalLoading ?? (shouldSelfFetch && internalLoading));

  const complementaryPerfume = useMemo(() => {
    const valid = candidates.filter((item) => item.id !== currentPerfume.id);
    if (valid.length === 0) return null;
    return valid.find((item) => item.stock_quantity > 0) ?? valid[0];
  }, [candidates, currentPerfume.id]);

  if (isLoading) {
    return (
      <div
        aria-label="Loading curated scent duo"
        className={cn(
          'animate-pulse overflow-hidden rounded-2xl border border-ivory-border bg-ivory-elevated p-5 sm:p-6',
          className
        )}
      >
        <div className="h-3 w-32 bg-ivory-surface" />
        <div className="mt-2 h-6 w-56 bg-ivory-surface" />
        <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="h-24 bg-ivory-surface" />
          <div className="h-6 w-6 bg-ivory-surface" />
          <div className="h-24 bg-ivory-surface" />
        </div>
        <div className="mt-4 h-11 w-full bg-ivory-surface" />
      </div>
    );
  }

  if (!complementaryPerfume) {
    return null;
  }

  const currentImage =
    safeUrl(currentPerfume.image_url, { fallback: FALLBACK_IMAGE }) || FALLBACK_IMAGE;
  const partnerImage =
    safeUrl(complementaryPerfume.image_url, { fallback: FALLBACK_IMAGE }) ||
    FALLBACK_IMAGE;

  const combinedPrice =
    Number(currentPerfume.price_pkr) + Number(complementaryPerfume.price_pkr);
  const qualifiesFreeShipping = combinedPrice >= freeShippingThreshold;
  const isDuoUnavailable =
    currentPerfume.stock_quantity <= 0 || complementaryPerfume.stock_quantity <= 0;

  const handleAddDuo = () => {
    if (isDuoUnavailable) return;
    addMultipleItems(
      [
        {
          product: {
            id: currentPerfume.id,
            name: currentPerfume.name,
            price_pkr: currentPerfume.price_pkr,
            image_url: currentImage,
            scent_group: currentPerfume.scent_group,
            intensity: currentPerfume.intensity,
            stock_quantity: currentPerfume.stock_quantity,
          },
          qty: 1,
        },
        {
          product: {
            id: complementaryPerfume.id,
            name: complementaryPerfume.name,
            price_pkr: complementaryPerfume.price_pkr,
            image_url: partnerImage,
            scent_group: complementaryPerfume.scent_group,
            intensity: complementaryPerfume.intensity,
            stock_quantity: complementaryPerfume.stock_quantity,
          },
          qty: 1,
        },
      ],
      true
    );
  };

  return (
    <section
      aria-labelledby="frequently-bought-heading"
      className={cn(
        'overflow-hidden rounded-2xl border border-ivory-border bg-ivory-elevated p-5 sm:p-6',
        className
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ivory-border pb-3">
        <div>
          <p className="eyebrow-label text-gold-ink">Curated Layering Duo</p>
          <h2
            id="frequently-bought-heading"
            className="mt-1 font-serif text-xl font-normal text-ivory-ink sm:text-2xl"
          >
            Frequently Bought Together
          </h2>
        </div>
        <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-ivory-muted">
          2 × 50ml Bottles
        </span>
      </div>

      {/* Duo Pair Row */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
        {/* Current Bottle */}
        <div className="flex items-center gap-3 rounded-xl border border-ivory-border bg-ivory-surface/70 p-2.5">
          <div className="aspect-[4/5] w-14 shrink-0 overflow-hidden rounded-lg border border-ivory-border bg-ivory-bg">
            <img
              src={currentImage}
              alt={currentPerfume.name}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-ink">
              This Creation
            </p>
            <p className="truncate font-serif text-base font-medium text-ivory-ink">
              {currentPerfume.name}
            </p>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-ivory-muted">
              {formatPKR(currentPerfume.price_pkr)}
            </p>
          </div>
        </div>

        {/* Plus Connector */}
        <div className="flex items-center justify-center" aria-hidden="true">
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-ivory-border bg-ivory-bg text-ivory-muted">
            <Plus className="h-3.5 w-3.5" />
          </span>
        </div>

        {/* Complementary Bottle */}
        <Link
          to={`/product/${complementaryPerfume.id}`}
          className="group flex items-center gap-3 rounded-xl border border-ivory-border bg-ivory-surface/70 p-2.5 transition-colors hover:border-gold-accent"
        >
          <div className="aspect-[4/5] w-14 shrink-0 overflow-hidden rounded-lg border border-ivory-border bg-ivory-bg">
            <img
              src={partnerImage}
              alt={complementaryPerfume.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ivory-muted">
              {complementaryPerfume.scent_group} Pair
            </p>
            <p className="truncate font-serif text-base font-medium text-ivory-ink transition-colors group-hover:text-gold-ink">
              {complementaryPerfume.name}
            </p>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-ivory-muted">
              {formatPKR(complementaryPerfume.price_pkr)}
            </p>
          </div>
        </Link>
      </div>

      {/* Combined Total & Action */}
      <div className="mt-4 flex flex-col gap-3 border-t border-ivory-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-muted">
              Combined Duo Total
            </span>
            {qualifiesFreeShipping ? (
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-[#15803D]">
                <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unlocks Free Nationwide Delivery</span>
              </p>
            ) : null}
          </div>
          <span className="font-mono text-lg font-semibold tabular-nums text-ivory-ink">
            {formatPKR(combinedPrice)}
          </span>
        </div>

        <button
          type="button"
          onClick={handleAddDuo}
          disabled={isDuoUnavailable}
          aria-label={
            isDuoUnavailable
              ? 'Duo unavailable due to stock'
              : `Add ${currentPerfume.name} and ${complementaryPerfume.name} duo to cart for ${formatPKR(combinedPrice)}`
          }
          className={cn(
            'flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-5 text-xs font-semibold uppercase tracking-[0.16em] transition-colors',
            isDuoUnavailable
              ? 'cursor-not-allowed border-ivory-border bg-ivory-surface text-ivory-muted opacity-70'
              : 'border-ivory-ink bg-ivory-surface text-ivory-ink hover:border-gold-accent hover:bg-ivory-ink hover:text-ivory-bg'
          )}
        >
          <ShoppingCart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{isDuoUnavailable ? 'Duo Currently Unavailable' : 'Add Duo to Cart'}</span>
        </button>
      </div>
    </section>
  );
}
