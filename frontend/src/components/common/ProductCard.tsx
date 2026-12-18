import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Star } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { safeUrl } from '@/lib/api';
import { getHoverImageUrl } from '@/lib/metadata';
import { cn, formatPKR } from '@/lib/utils';
import type { PerfumeResponse } from '@/types/api';

export interface ProductCardProps {
  perfume: PerfumeResponse;
  className?: string;
  priorityImage?: boolean;
}

function getPrimaryNote(noteGroup: string): string {
  return noteGroup.split(',')[0]?.trim() || noteGroup;
}

export function ProductCard({
  perfume,
  className,
  priorityImage = false,
}: ProductCardProps) {
  const { addItem } = useCart();
  const [secondaryFailed, setSecondaryFailed] = useState(false);

  const primaryImage =
    safeUrl(perfume.image_url, { fallback: '/static/images/aura_oud.png' }) ||
    '/static/images/aura_oud.png';
  const rawHoverImage = getHoverImageUrl(perfume);
  const hoverImage = safeUrl(rawHoverImage);
  const hasSecondarySwap =
    Boolean(hoverImage) && hoverImage !== primaryImage && !secondaryFailed;

  const isOutOfStock = perfume.stock_quantity <= 0;
  const isLowStock = perfume.stock_quantity > 0 && perfume.stock_quantity <= 5;
  const ratingVal = Number(perfume.average_rating ?? 0);
  const reviewsCount = Number(perfume.reviews_count ?? 0);
  const formattedPrice = formatPKR(perfume.price_pkr);
  const productHref = `/product/${perfume.id}`;

  const handleAddToCart = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (isOutOfStock) return;
    addItem({
      id: perfume.id,
      name: perfume.name,
      price: perfume.price_pkr,
      image: primaryImage,
      scent_group: perfume.scent_group,
      intensity: perfume.intensity,
      stock_quantity: perfume.stock_quantity,
    });
  };

  return (
    <article
      className={cn(
        'group flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.06] bg-[#121216] transition-[border-color,transform] duration-300 hover:-translate-y-1 hover:border-gold-primary/35',
        className
      )}
    >
      <div>
        {/* 4:5 Image Frame with Hover Secondary Swap */}
        <Link
          to={productHref}
          aria-label={`View ${perfume.name} fragrance details`}
          className="relative block aspect-[4/5] w-full overflow-hidden border-b border-white/[0.06] bg-obsidian-surface"
        >
          <img
            src={primaryImage}
            alt={`${perfume.name} 50ml bottle by Scentice`}
            loading={priorityImage ? 'eager' : 'lazy'}
            className={cn(
              'h-full w-full object-cover transition-[transform,opacity] duration-500',
              hasSecondarySwap
                ? 'group-hover:scale-[1.03] group-hover:opacity-0'
                : 'group-hover:scale-[1.03]',
              isOutOfStock && 'opacity-50 grayscale-[35%]'
            )}
          />

          {hasSecondarySwap && hoverImage ? (
            <img
              src={hoverImage}
              alt={`${perfume.name} studio angle`}
              loading="lazy"
              onError={() => setSecondaryFailed(true)}
              className={cn(
                'absolute inset-0 h-full w-full object-cover opacity-0 transition-[transform,opacity] duration-500 group-hover:scale-[1.03] group-hover:opacity-100',
                isOutOfStock && 'grayscale-[35%]'
              )}
            />
          ) : null}

          {/* Top-Left Scent Group Badge */}
          <span className="absolute left-2 top-2 z-10 rounded-full border border-gold-primary/40 bg-obsidian-bg/85 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-gold-primary backdrop-blur-sm sm:left-3 sm:top-3 sm:px-3 sm:py-1 sm:text-[10px] sm:tracking-[0.2em]">
            {perfume.scent_group}
          </span>

          {/* Stock Badge (bottom-left on narrow 2-col mobile, top-right on sm+) */}
          {isOutOfStock ? (
            <span className="absolute bottom-2 left-2 z-10 rounded-full border border-red-400/40 bg-obsidian-bg/90 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-red-400 backdrop-blur-sm sm:bottom-auto sm:left-auto sm:right-3 sm:top-3 sm:px-3 sm:py-1 sm:text-[10px] sm:tracking-[0.18em]">
              Out of Stock
            </span>
          ) : isLowStock ? (
            <span className="absolute bottom-2 left-2 z-10 rounded-full border border-amber-400/40 bg-obsidian-bg/90 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-amber-300 backdrop-blur-sm sm:bottom-auto sm:left-auto sm:right-3 sm:top-3 sm:px-3 sm:py-1 sm:text-[10px] sm:tracking-[0.18em]">
              Only {perfume.stock_quantity} Left
            </span>
          ) : (
            <span className="absolute bottom-2 left-2 z-10 rounded-full border border-emerald-400/30 bg-obsidian-bg/80 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-emerald-300 backdrop-blur-sm sm:bottom-auto sm:left-auto sm:right-3 sm:top-3 sm:px-3 sm:py-1 sm:text-[10px] sm:tracking-[0.18em]">
              In Stock
            </span>
          )}

          {/* Out-of-Stock Overlay */}
          {isOutOfStock ? (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-obsidian-bg/40">
              <span className="rounded-full border border-white/25 bg-obsidian-bg/90 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-obsidian-text">
                Currently Sold Out
              </span>
            </div>
          ) : null}
        </Link>

        {/* Centered Typography & Olfactory Metadata */}
        <div className="px-3.5 pb-3 pt-4 text-center sm:px-5 sm:pb-4 sm:pt-5">
          <Link to={productHref} className="block">
            <h3 className="font-serif text-lg font-normal tracking-tight text-obsidian-text transition-colors duration-200 group-hover:text-gold-primary sm:text-2xl">
              {perfume.name}
            </h3>
          </Link>

          <p className="mt-1 flex items-center justify-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-obsidian-muted">
            <span>{perfume.intensity}</span>
            <span aria-hidden="true" className="text-gold-primary/60">
              •
            </span>
            <span>50ml</span>
          </p>

          {/* Rating Summary */}
          <div className="mt-2.5 flex min-h-[1.25rem] items-center justify-center gap-1.5 tabular-nums">
            {reviewsCount > 0 ? (
              <>
                <div
                  className="flex items-center gap-0.5 text-gold-primary"
                  aria-label={`${ratingVal.toFixed(1)} out of 5 stars`}
                >
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star
                      key={index}
                      className={cn(
                        'h-3 w-3',
                        index < Math.round(ratingVal)
                          ? 'fill-gold-primary text-gold-primary'
                          : 'text-white/20'
                      )}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <span className="text-[11px] font-medium text-obsidian-text">
                  {ratingVal.toFixed(1)}
                </span>
                <span className="text-[11px] text-obsidian-muted">
                  ({reviewsCount})
                </span>
              </>
            ) : (
              <span className="text-[11px] text-obsidian-muted">
                Signature Edition
              </span>
            )}
          </div>

          {/* Compact 3-Note Line */}
          <div className="mt-3.5 border-t border-white/[0.06] pt-3">
            <p
              className="truncate text-[11px] tracking-wide text-obsidian-muted"
              title={`${perfume.top_note} • ${perfume.heart_note} • ${perfume.base_note}`}
            >
              <span>{getPrimaryNote(perfume.top_note)}</span>
              <span className="mx-1.5 text-gold-primary/70" aria-hidden="true">
                •
              </span>
              <span>{getPrimaryNote(perfume.heart_note)}</span>
              <span className="mx-1.5 text-gold-primary/70" aria-hidden="true">
                •
              </span>
              <span>{getPrimaryNote(perfume.base_note)}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Price & Single-Line Full-Width CTA */}
      <div className="px-3.5 pb-4 pt-1 sm:px-5 sm:pb-5">
        <p className="mb-3 text-center font-mono text-base font-semibold tabular-nums tracking-tight text-obsidian-text sm:text-lg">
          {formattedPrice}
        </p>
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isOutOfStock}
          aria-label={
            isOutOfStock
              ? `${perfume.name} is out of stock`
              : `Add ${perfume.name} to cart for ${formattedPrice}`
          }
          className={cn(
            'flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 text-[11px] font-semibold tracking-wide transition-[background-color,border-color,color,transform] duration-200 sm:h-11 sm:px-4 sm:text-xs',
            isOutOfStock
              ? 'cursor-not-allowed border border-white/[0.08] bg-white/[0.03] text-obsidian-muted opacity-60'
              : 'border border-gold-primary/35 bg-gold-primary/10 text-gold-primary hover:border-gold-primary hover:bg-gold-primary hover:text-obsidian-bg active:scale-[0.99]'
          )}
        >
          <ShoppingCart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{isOutOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
        </button>
      </div>
    </article>
  );
}
