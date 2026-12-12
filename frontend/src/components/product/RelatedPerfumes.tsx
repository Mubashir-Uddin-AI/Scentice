import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Star } from 'lucide-react';
import { fetchRelatedPerfumes, safeUrl } from '@/lib/api';
import { getHoverImageUrl, getPerfumeMetadata } from '@/lib/metadata';
import { cn, formatPKR } from '@/lib/utils';
import type { PerfumeResponse } from '@/types/api';

const FALLBACK_IMAGE = '/static/images/aura_oud.png';

export interface RelatedPerfumesProps {
  currentPerfumeId: number;
  relatedPerfumes?: PerfumeResponse[];
  isLoading?: boolean;
  className?: string;
}

export function RelatedPerfumes({
  currentPerfumeId,
  relatedPerfumes,
  isLoading: externalLoading,
  className,
}: RelatedPerfumesProps) {
  const [fetchedItems, setFetchedItems] = useState<PerfumeResponse[]>([]);
  const [internalLoading, setInternalLoading] = useState(false);
  const [failedSecondary, setFailedSecondary] = useState<Record<number, boolean>>({});

  const shouldSelfFetch = relatedPerfumes === undefined;

  useEffect(() => {
    if (!shouldSelfFetch) return;
    let active = true;
    setInternalLoading(true);

    fetchRelatedPerfumes(currentPerfumeId)
      .then((items) => {
        if (active) {
          setFetchedItems(Array.isArray(items) ? items : []);
        }
      })
      .catch(() => {
        if (active) {
          setFetchedItems([]);
        }
      })
      .finally(() => {
        if (active) setInternalLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentPerfumeId, shouldSelfFetch]);

  const items = (relatedPerfumes ?? fetchedItems)
    .filter((item) => item.id !== currentPerfumeId)
    .slice(0, 4);
  const isLoading = Boolean(externalLoading ?? (shouldSelfFetch && internalLoading));

  if (isLoading) {
    return (
      <section aria-label="Loading related fragrances" className={cn('pt-6', className)}>
        <div className="mb-8 border-b border-ivory-border pb-4">
          <div className="h-3 w-28 animate-pulse bg-ivory-surface" />
          <div className="mt-2 h-8 w-64 animate-pulse bg-ivory-surface" />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="animate-pulse border border-ivory-border bg-ivory-elevated"
            >
              <div className="aspect-[4/5] w-full bg-ivory-surface" />
              <div className="space-y-2 p-4">
                <div className="mx-auto h-5 w-2/3 bg-ivory-surface" />
                <div className="mx-auto h-3 w-1/2 bg-ivory-surface" />
                <div className="mt-3 h-9 w-full bg-ivory-surface" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="related-perfumes-heading"
      className={cn('border-t border-ivory-border pt-12', className)}
    >
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow-label text-gold-ink">Olfactory Affinities</p>
          <h2
            id="related-perfumes-heading"
            className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-ivory-ink sm:text-4xl"
          >
            Complementary Creations
          </h2>
        </div>

        <Link
          to="/collections"
          className="inline-flex items-center gap-2 border-b border-ivory-ink/40 pb-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-ivory-ink transition-colors hover:border-gold-ink hover:text-gold-ink"
        >
          <span>View Full Catalog</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* 4-Column Desktop / 2-Column Mobile Grid */}
      <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {items.map((item) => {
          const primaryImage =
            safeUrl(item.image_url, { fallback: FALLBACK_IMAGE }) || FALLBACK_IMAGE;
          const rawHover = getHoverImageUrl(item);
          const hoverImage = safeUrl(rawHover);
          const hasHover =
            Boolean(hoverImage) &&
            hoverImage !== primaryImage &&
            !failedSecondary[item.id];
          const meta = getPerfumeMetadata(item);
          const isOutOfStock = item.stock_quantity <= 0;
          const ratingVal = Number(item.average_rating ?? 0);
          const reviewsCount = Number(item.reviews_count ?? 0);
          const href = `/product/${item.id}`;

          return (
            <article
              key={item.id}
              className="group flex min-w-0 flex-col justify-between rounded-none border border-ivory-border bg-ivory-elevated transition-colors duration-300 hover:border-gold-accent"
            >
              <div>
                <Link
                  to={href}
                  aria-label={`Explore ${item.name}`}
                  className="relative block aspect-[4/5] w-full overflow-hidden border-b border-ivory-border bg-ivory-surface"
                >
                  <img
                    src={primaryImage}
                    alt={`${item.name} 50ml bottle`}
                    loading="lazy"
                    className={cn(
                      'h-full w-full object-cover transition-all duration-700',
                      hasHover
                        ? 'group-hover:opacity-0 group-hover:scale-105'
                        : 'group-hover:scale-105',
                      isOutOfStock && 'opacity-60 grayscale-[25%]'
                    )}
                  />

                  {hasHover && hoverImage ? (
                    <img
                      src={hoverImage}
                      alt={`${item.name} studio angle`}
                      loading="lazy"
                      onError={() =>
                        setFailedSecondary((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className={cn(
                        'absolute inset-0 h-full w-full object-cover opacity-0 transition-all duration-500 group-hover:opacity-100 group-hover:scale-105',
                        isOutOfStock && 'grayscale-[25%]'
                      )}
                    />
                  ) : null}

                  <span className="absolute left-2.5 top-2.5 z-10 rounded-pill border border-gold-accent/45 bg-ivory-bg/95 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-gold-ink backdrop-blur-sm sm:left-3 sm:top-3 sm:px-2.5 sm:text-[10px]">
                    {item.scent_group}
                  </span>

                  {isOutOfStock ? (
                    <span className="absolute bottom-2.5 left-2.5 z-10 rounded-pill border border-red-700/35 bg-ivory-bg/95 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#B91C1C] sm:bottom-auto sm:left-auto sm:right-3 sm:top-3 sm:tracking-[0.16em]">
                      Out of Stock
                    </span>
                  ) : null}
                </Link>

                <div className="px-3.5 pb-4 pt-4 text-center sm:px-4">
                  <Link to={href} className="block">
                    <h3 className="font-serif text-lg font-normal text-ivory-ink transition-colors group-hover:text-gold-ink sm:text-xl">
                      {item.name}
                    </h3>
                  </Link>

                  <p className="mt-1 line-clamp-1 text-[11px] text-ivory-muted">
                    {meta.subtitle}
                  </p>

                  <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                    {item.intensity} · 50ml
                  </p>

                  <div className="mt-2 flex min-h-[1.1rem] items-center justify-center gap-1">
                    {reviewsCount > 0 ? (
                      <>
                        <Star
                          className="h-3 w-3 fill-gold-accent text-gold-accent"
                          aria-hidden="true"
                        />
                        <span className="text-[11px] font-medium text-ivory-ink">
                          {ratingVal.toFixed(1)}
                        </span>
                        <span className="text-[11px] text-ivory-muted">
                          ({reviewsCount})
                        </span>
                      </>
                    ) : (
                      <span className="text-[11px] italic text-ivory-muted">
                        House Signature
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <Link
                to={href}
                className="flex items-stretch border-t border-ivory-border bg-ivory-surface text-[10px] font-semibold uppercase tracking-[0.08em] text-ivory-ink transition-colors hover:bg-ivory-ink hover:text-ivory-bg sm:text-[11px] sm:tracking-[0.16em]"
              >
                <span className="flex flex-1 items-center justify-center whitespace-nowrap px-2 py-3 sm:px-2.5">
                  Explore
                </span>
                <span className="flex items-center justify-center whitespace-nowrap border-l border-ivory-border px-2 py-3 font-mono tracking-[0.04em] group-hover:border-ivory-bg/20 sm:px-2.5 sm:tracking-[0.06em]">
                  {formatPKR(item.price_pkr)}
                </span>
              </Link>
            </article>
          );
        })}
      </div>
    </section>
  );
}
