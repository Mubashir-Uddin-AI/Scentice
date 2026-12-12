import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronRight,
  Droplets,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { FrequentlyBoughtTogether } from '@/components/product/FrequentlyBoughtTogether';
import { OlfactoryPyramid } from '@/components/product/OlfactoryPyramid';
import { PerformanceMatrix } from '@/components/product/PerformanceMatrix';
import { ProductGallery } from '@/components/product/ProductGallery';
import { ProductReviews } from '@/components/product/ProductReviews';
import { RelatedPerfumes } from '@/components/product/RelatedPerfumes';
import { Button } from '@/components/ui/button';
import { useCart } from '@/context/CartContext';
import {
  ApiError,
  fetchCollections,
  fetchPerfumeById,
  fetchPerfumeSchema,
  fetchRelatedPerfumes,
  safeUrl,
} from '@/lib/api';
import { getPerfumeMetadata } from '@/lib/metadata';
import { cn, formatPKR } from '@/lib/utils';
import type { CollectionResponse, PerfumeResponse } from '@/types/api';

const FALLBACK_IMAGE = '/static/images/aura_oud.png';

function parsePerfumeId(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function ProductDetailSkeleton() {
  return (
    <div className="mx-auto max-w-container px-5 py-8 md:px-8 lg:px-20 lg:py-12">
      <div className="mb-8 h-4 w-56 animate-pulse bg-ivory-surface" />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12 xl:gap-14">
        <div className="space-y-3 lg:col-span-7">
          <div className="aspect-[4/5] w-full animate-pulse border border-ivory-border bg-ivory-surface" />
          <div className="grid grid-cols-3 gap-3">
            <div className="aspect-square animate-pulse border border-ivory-border bg-ivory-surface" />
            <div className="aspect-square animate-pulse border border-ivory-border bg-ivory-surface" />
            <div className="aspect-square animate-pulse border border-ivory-border bg-ivory-surface" />
          </div>
        </div>
        <div className="space-y-6 lg:col-span-5">
          <div className="h-3 w-36 animate-pulse bg-ivory-surface" />
          <div className="h-12 w-3/4 animate-pulse bg-ivory-surface" />
          <div className="h-5 w-2/3 animate-pulse bg-ivory-surface" />
          <div className="h-10 w-44 animate-pulse bg-ivory-surface" />
          <div className="h-14 w-full animate-pulse bg-ivory-surface" />
          <div className="h-56 w-full animate-pulse border border-ivory-border bg-ivory-surface" />
        </div>
      </div>
    </div>
  );
}

export function ProductDetailPage() {
  const { id: routeId } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const { addItem, freeShippingThreshold } = useCart();

  const rawId = routeId ?? searchParams.get('id');
  const perfumeId = useMemo(() => parsePerfumeId(rawId), [rawId]);

  const [perfume, setPerfume] = useState<PerfumeResponse | null>(null);
  const [collections, setCollections] = useState<CollectionResponse[]>([]);
  const [relatedPerfumes, setRelatedPerfumes] = useState<PerfumeResponse[]>([]);
  const [isLoadingProduct, setIsLoadingProduct] = useState(true);
  const [isLoadingRelated, setIsLoadingRelated] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const [liveRating, setLiveRating] = useState<{
    average: number;
    count: number;
  } | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [perfumeId]);

  // Load main product, collections, and related perfumes
  useEffect(() => {
    let active = true;

    if (perfumeId === null) {
      setPerfume(null);
      setRelatedPerfumes([]);
      setIsLoadingProduct(false);
      setIsLoadingRelated(false);
      setNotFound(true);
      setFetchError(null);
      setLiveRating(null);
      return;
    }

    setPerfume(null);
    setIsLoadingProduct(true);
    setIsLoadingRelated(true);
    setNotFound(false);
    setFetchError(null);
    setLiveRating(null);

    fetchPerfumeById(perfumeId)
      .then((found) => {
        if (!active) return;
        if (!found) {
          setPerfume(null);
          setNotFound(true);
          return;
        }
        setPerfume(found);
        setLiveRating({
          average: Number(found.average_rating ?? 0),
          count: Number(found.reviews_count ?? 0),
        });
      })
      .catch((err: unknown) => {
        if (!active) return;
        setPerfume(null);
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
          return;
        }
        setFetchError(
          err instanceof Error
            ? err.message
            : 'Unable to load fragrance details right now.'
        );
      })
      .finally(() => {
        if (active) setIsLoadingProduct(false);
      });

    fetchCollections()
      .then((list) => {
        if (active) setCollections(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        // Non-blocking fallback
      });

    fetchRelatedPerfumes(perfumeId)
      .then((list) => {
        if (active) setRelatedPerfumes(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setRelatedPerfumes([]);
      })
      .finally(() => {
        if (active) setIsLoadingRelated(false);
      });

    return () => {
      active = false;
    };
  }, [perfumeId, retryToken]);

  // Inject SEO JSON-LD safely via script.textContent
  useEffect(() => {
    if (!perfume) return;

    const previousTitle = document.title;
    document.title = `${perfume.name} | Scentice Luxury Perfumery`;

    let active = true;
    let scriptEl: HTMLScriptElement | null = null;

    fetchPerfumeSchema(perfume.id)
      .then((schema) => {
        if (!active || !schema) return;
        scriptEl = document.createElement('script');
        scriptEl.type = 'application/ld+json';
        scriptEl.setAttribute('data-scentice-product-schema', String(perfume.id));
        scriptEl.textContent = JSON.stringify(schema);
        document.head.appendChild(scriptEl);
      })
      .catch(() => {
        // Non-critical SEO schema enhancement
      });

    return () => {
      active = false;
      document.title = previousTitle;
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
    };
  }, [perfume]);

  const handleReviewsSummaryChange = useCallback(
    (averageRating: number, reviewsCount: number) => {
      setLiveRating({ average: averageRating, count: reviewsCount });
    },
    []
  );

  const handleScrollToReviews = () => {
    const target = document.getElementById('customer-impressions');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const matchedCollection = useMemo(() => {
    if (!perfume || perfume.collection_id == null) return null;
    return collections.find((c) => c.id === perfume.collection_id) ?? null;
  }, [collections, perfume]);

  if (isLoadingProduct) {
    return (
      <div className="surface-ivory min-h-screen bg-ivory-bg text-ivory-ink">
        <ProductDetailSkeleton />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="surface-ivory min-h-screen bg-ivory-bg px-5 py-16 text-ivory-ink md:px-8 lg:px-20">
        <div className="mx-auto max-w-xl border border-ivory-border bg-ivory-elevated p-8 text-center sm:p-10">
          <p className="eyebrow-label text-gold-ink">Temporary Interruption</p>
          <h1 className="mt-2 font-serif text-3xl font-normal text-ivory-ink">
            Unable to Retrieve Creation
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ivory-muted">{fetchError}</p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Button
              type="button"
              onClick={() => setRetryToken((prev) => prev + 1)}
              className="bg-ivory-ink text-ivory-bg hover:bg-[#292524]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Try Again</span>
            </Button>
            <Button
              asChild
              variant="outline"
              className="border-ivory-border bg-ivory-surface text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
            >
              <Link to="/collections">Browse Catalog</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !perfume) {
    return (
      <div className="surface-ivory min-h-screen bg-ivory-bg px-5 py-16 text-ivory-ink md:px-8 lg:px-20">
        <div className="mx-auto max-w-xl border border-ivory-border bg-ivory-elevated p-8 text-center sm:p-12">
          <p className="eyebrow-label text-gold-ink">404 · Creation Unavailable</p>
          <h1 className="mt-2 font-serif text-3xl font-normal text-ivory-ink sm:text-4xl">
            Fragrance Not Found
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ivory-muted">
            The requested bottle could not be located in our current archive. Explore
            our signature collections to discover your next accord.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button
              asChild
              className="bg-ivory-ink text-ivory-bg hover:bg-[#292524]"
            >
              <Link to="/collections">
                <span>Explore Catalog</span>
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="border-ivory-border bg-ivory-surface text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
            >
              <Link to="/">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Return Home</span>
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const metadata = getPerfumeMetadata(perfume);
  const primaryImage =
    safeUrl(perfume.image_url, { fallback: FALLBACK_IMAGE }) || FALLBACK_IMAGE;
  const isOutOfStock = perfume.stock_quantity <= 0;
  const isLowStock = perfume.stock_quantity > 0 && perfume.stock_quantity <= 5;
  const formattedPrice = formatPKR(perfume.price_pkr);

  const ratingValue = liveRating?.average ?? Number(perfume.average_rating ?? 0);
  const reviewsCount = liveRating?.count ?? Number(perfume.reviews_count ?? 0);

  const collectionEyebrowLabel = matchedCollection
    ? matchedCollection.name
    : `${perfume.scent_group} Collection`;
  const collectionEyebrowHref = matchedCollection
    ? `/collections?collection=${matchedCollection.id}`
    : `/collections?scent=${encodeURIComponent(perfume.scent_group)}`;

  const handleAddToBag = () => {
    if (isOutOfStock) return;
    addItem({
      id: perfume.id,
      name: perfume.name,
      price_pkr: perfume.price_pkr,
      image_url: primaryImage,
      scent_group: perfume.scent_group,
      intensity: perfume.intensity,
      stock_quantity: perfume.stock_quantity,
    });
  };

  return (
    <div className="surface-ivory min-h-screen bg-ivory-bg pb-28 text-ivory-ink lg:pb-20">
      <div className="mx-auto max-w-container px-5 pt-6 md:px-8 lg:px-20 lg:pt-10">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="mb-6 lg:mb-8">
          <ol className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-muted">
            <li>
              <Link
                to="/"
                className="transition-colors hover:text-gold-ink"
              >
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="text-ivory-border">
              <ChevronRight className="h-3.5 w-3.5" />
            </li>
            <li>
              <Link
                to="/collections"
                className="transition-colors hover:text-gold-ink"
              >
                Catalog
              </Link>
            </li>
            <li aria-hidden="true" className="text-ivory-border">
              <ChevronRight className="h-3.5 w-3.5" />
            </li>
            <li aria-current="page" className="text-ivory-ink">
              {perfume.name}
            </li>
          </ol>
        </nav>

        {/* Main Editorial Two-Column Architecture */}
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-10 xl:gap-x-14">
          {/* Left Top: Interactive Gallery */}
          <div className="lg:col-span-7 lg:col-start-1 lg:row-start-1">
            <ProductGallery perfume={perfume} />
          </div>

          {/* Right Column: Product Header, Buy Box, Performance Matrix & Frequently Bought Together */}
          <div className="space-y-7 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1">
            <header className="border-b border-ivory-border pb-6">
              <Link
                to={collectionEyebrowHref}
                className="eyebrow-label inline-block text-gold-ink transition-colors hover:underline"
              >
                {collectionEyebrowLabel}
              </Link>

              <h1 className="mt-2 font-serif text-4xl font-normal leading-[1.06] tracking-tight text-ivory-ink sm:text-5xl">
                {perfume.name}
              </h1>

              <p className="mt-2.5 text-base font-normal leading-relaxed text-ivory-muted">
                {metadata.subtitle}
              </p>

              {/* Clickable Rating Summary scrolling to Reviews */}
              <div className="mt-4">
                <button
                  type="button"
                  onClick={handleScrollToReviews}
                  className="group inline-flex items-center gap-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent"
                >
                  <span
                    className="flex items-center gap-0.5"
                    aria-hidden="true"
                  >
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={cn(
                          'h-3.5 w-3.5',
                          reviewsCount > 0 && idx < Math.round(ratingValue)
                            ? 'fill-gold-accent text-gold-accent'
                            : 'text-ivory-border'
                        )}
                      />
                    ))}
                  </span>
                  {reviewsCount > 0 ? (
                    <span className="text-xs font-medium text-ivory-ink group-hover:text-gold-ink">
                      {ratingValue.toFixed(1)}{' '}
                      <span className="text-ivory-muted group-hover:text-gold-ink">
                        ({reviewsCount}{' '}
                        {reviewsCount === 1 ? 'Review' : 'Reviews'})
                      </span>
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-ivory-muted underline-offset-4 group-hover:text-gold-ink group-hover:underline">
                      Be the first to review
                    </span>
                  )}
                </button>
              </div>

              {/* Price + Canonical 50ml & Concentration Badges */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <p className="font-mono text-2xl font-semibold tracking-tight text-ivory-ink sm:text-3xl">
                  {formattedPrice}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-pill border border-ivory-border bg-ivory-surface px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-ivory-ink">
                    50ml
                  </span>
                  <span className="rounded-pill border border-gold-accent/45 bg-ivory-surface px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-ink">
                    {perfume.intensity}
                  </span>
                </div>
              </div>

              {/* Stock Readout */}
              <div className="mt-3 flex items-center gap-2 text-xs">
                <span
                  aria-hidden="true"
                  className={cn(
                    'inline-block h-2 w-2 rounded-full',
                    isOutOfStock
                      ? 'bg-[#B91C1C]'
                      : isLowStock
                      ? 'bg-[#B45309]'
                      : 'bg-[#15803D]'
                  )}
                />
                {isOutOfStock ? (
                  <span className="font-medium text-[#B91C1C]">
                    Currently Out of Stock
                  </span>
                ) : isLowStock ? (
                  <span className="font-medium text-[#B45309]">
                    Low Stock — Only {perfume.stock_quantity}{' '}
                    {perfume.stock_quantity === 1 ? 'bottle' : 'bottles'} remaining
                  </span>
                ) : (
                  <span className="font-medium text-[#15803D]">
                    In Stock — Ready for Same-Day Dispatch
                  </span>
                )}
              </div>

              {/* Primary Split Architectural CTA */}
              <div className="mt-6">
                <button
                  type="button"
                  onClick={handleAddToBag}
                  disabled={isOutOfStock}
                  aria-label={
                    isOutOfStock
                      ? `${perfume.name} is out of stock`
                      : `Add ${perfume.name} to bag for ${formattedPrice}`
                  }
                  className={cn(
                    'flex w-full items-stretch rounded-none border text-xs font-semibold uppercase tracking-[0.18em] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent',
                    isOutOfStock
                      ? 'cursor-not-allowed border-ivory-border bg-ivory-surface text-ivory-muted opacity-70'
                      : 'border-ivory-ink bg-ivory-ink text-ivory-bg hover:border-gold-ink hover:bg-[#292524]'
                  )}
                >
                  <span className="flex flex-1 items-center justify-center gap-2.5 px-5 py-4">
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span>{isOutOfStock ? 'Out of Stock' : 'Add to Bag'}</span>
                  </span>
                  <span
                    className={cn(
                      'flex items-center justify-center border-l px-5 py-4 font-mono text-xs tracking-[0.08em]',
                      isOutOfStock ? 'border-ivory-border' : 'border-white/20'
                    )}
                  >
                    {formattedPrice}
                  </span>
                </button>
              </div>

              {/* Localized Pakistani Service Assurances */}
              <ul className="mt-5 grid grid-cols-1 gap-2.5 border-t border-ivory-border pt-4 text-xs text-ivory-muted">
                <li className="flex items-center gap-2.5">
                  <Truck
                    className="h-3.5 w-3.5 shrink-0 text-gold-ink"
                    aria-hidden="true"
                  />
                  <span>
                    Free Nationwide Delivery on orders above{' '}
                    <strong className="font-medium text-ivory-ink">
                      {formatPKR(freeShippingThreshold)}
                    </strong>
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <ShieldCheck
                    className="h-3.5 w-3.5 shrink-0 text-gold-ink"
                    aria-hidden="true"
                  />
                  <span>
                    Cash on Delivery (COD), EasyPaisa, JazzCash &amp; Meezan IBFT
                    accepted
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Droplets
                    className="h-3.5 w-3.5 shrink-0 text-gold-ink"
                    aria-hidden="true"
                  />
                  <span>
                    Original Scentice formulation · High-concentration 50ml
                    atomizer
                  </span>
                </li>
              </ul>
            </header>

            {/* Performance Matrix */}
            <PerformanceMatrix perfume={perfume} />

            {/* Frequently Bought Together */}
            <FrequentlyBoughtTogether
              currentPerfume={perfume}
              relatedPerfumes={relatedPerfumes}
              isLoading={isLoadingRelated}
            />
          </div>

          {/* Left Lower: Olfactory Journey, Scent Pyramid & Customer Impressions */}
          <div className="space-y-8 lg:col-span-7 lg:col-start-1 lg:row-start-2">
            {/* Editorial "The Olfactory Journey" Card */}
            <section
              aria-labelledby="olfactory-journey-heading"
              className="rounded-none border border-ivory-border bg-ivory-elevated p-6 sm:p-8"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
                <p className="eyebrow-label text-gold-ink">House Narrative</p>
              </div>
              <h2
                id="olfactory-journey-heading"
                className="mt-1.5 font-serif text-2xl font-normal tracking-tight text-ivory-ink sm:text-3xl"
              >
                The Olfactory Journey
              </h2>
              <p className="mt-4 text-[15px] leading-[1.75] text-ivory-muted sm:text-base">
                {metadata.description}
              </p>
            </section>

            {/* Structured 3-Tier Olfactory Pyramid */}
            <OlfactoryPyramid perfume={perfume} />

            {/* Customer Impressions & Live Review Form */}
            <ProductReviews
              perfumeId={perfume.id}
              perfumeName={perfume.name}
              initialAverageRating={perfume.average_rating}
              initialReviewsCount={perfume.reviews_count}
              onSummaryChange={handleReviewsSummaryChange}
            />
          </div>
        </div>

        {/* Full-Width Related Creations Grid */}
        <RelatedPerfumes
          currentPerfumeId={perfume.id}
          relatedPerfumes={relatedPerfumes}
          isLoading={isLoadingRelated}
          className="mt-14"
        />
      </div>

      {/* Mobile (390px) Sticky Bottom Add-to-Bag Bar (z-30) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ivory-border bg-ivory-bg/95 px-4 py-3 shadow-[0_-8px_24px_rgba(28,25,23,0.08)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-container items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-serif text-base font-medium text-ivory-ink">
              {perfume.name}
            </p>
            <p className="font-mono text-xs font-semibold text-gold-ink">
              {formattedPrice} · 50ml
            </p>
          </div>

          <button
            type="button"
            onClick={handleAddToBag}
            disabled={isOutOfStock}
            aria-label={
              isOutOfStock
                ? `${perfume.name} is out of stock`
                : `Add ${perfume.name} to bag`
            }
            className={cn(
              'flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-none border px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors',
              isOutOfStock
                ? 'cursor-not-allowed border-ivory-border bg-ivory-surface text-ivory-muted opacity-70'
                : 'border-ivory-ink bg-ivory-ink text-ivory-bg active:bg-[#292524]'
            )}
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isOutOfStock ? 'Out of Stock' : 'Add to Bag'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProductDetailPage;
