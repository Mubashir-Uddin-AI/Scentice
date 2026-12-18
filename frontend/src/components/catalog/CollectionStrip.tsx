import { useEffect, useState } from 'react';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { fetchCollections, safeUrl } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { CollectionResponse } from '@/types/api';

export interface CollectionStripProps {
  activeCollectionId: number | null;
  onSelectCollection: (collectionId: number | null) => void;
  onCollectionsLoaded?: (collections: CollectionResponse[]) => void;
  onSettled?: () => void;
  className?: string;
}

const ALL_COLLECTIONS_IMAGE = '/static/images/expanded_hero_banner.png';

function formatSeriesIndex(index: number): string {
  return `Series ${String(index + 1).padStart(2, '0')}`;
}

export function CollectionStrip({
  activeCollectionId,
  onSelectCollection,
  onCollectionsLoaded,
  onSettled,
  className,
}: CollectionStripProps) {
  const [collections, setCollections] = useState<CollectionResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);

    fetchCollections()
      .then((data) => {
        if (cancelled) return;
        setCollections(data);
        onCollectionsLoaded?.(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : 'Unable to load collections.';
        setLoadError(message);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
          onSettled?.();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken, onCollectionsLoaded, onSettled]);

  const isAllActive = activeCollectionId === null;

  return (
    <section
      aria-label="House Fragrance Collections"
      className={cn('w-full', className)}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Sparkles
            className="h-3.5 w-3.5 text-gold-primary"
            aria-hidden="true"
          />
          <span className="eyebrow-label text-gold-primary">
            Curated House Series
          </span>
        </div>
        {!isLoading && !isAllActive ? (
          <button
            type="button"
            onClick={() => onSelectCollection(null)}
            className="rounded-full border border-white/15 bg-obsidian-card px-3.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-obsidian-muted transition-colors hover:border-gold-primary/60 hover:text-gold-primary"
          >
            View All Collections
          </button>
        ) : null}
      </div>

      {isLoading ? (
        <div
          className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4"
          aria-busy="true"
          aria-label="Loading collections"
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="relative aspect-[4/5] w-full animate-pulse overflow-hidden rounded-2xl border border-white/10 bg-obsidian-card sm:aspect-[4/4.6]"
            >
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian-bg via-obsidian-surface/60 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 space-y-2.5 p-4 sm:p-5">
                <div className="h-2.5 w-16 rounded-full bg-white/15" />
                <div className="h-6 w-3/4 rounded bg-white/15" />
                <div className="h-3 w-full rounded bg-white/10" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
          {/* All Collections Editorial Card */}
          <button
            type="button"
            onClick={() => onSelectCollection(null)}
            aria-pressed={isAllActive}
            className={cn(
              'group relative flex aspect-[4/5] w-full flex-col justify-between overflow-hidden rounded-2xl border text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-primary sm:aspect-[4/4.6]',
              isAllActive
                ? 'border-gold-primary bg-obsidian-card ring-2 ring-gold-primary/70 ring-offset-2 ring-offset-obsidian-bg shadow-[0_14px_34px_-14px_rgba(212,175,55,0.35)]'
                : 'border-white/15 bg-obsidian-surface hover:border-gold-primary/60'
            )}
          >
            <img
              src={ALL_COLLECTIONS_IMAGE}
              alt=""
              aria-hidden="true"
              loading="lazy"
              className={cn(
                'pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105',
                isAllActive ? 'opacity-95' : 'opacity-85 group-hover:opacity-95'
              )}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian-bg via-obsidian-bg/55 to-obsidian-bg/10"
            />

            {/* Top Floating Eyebrow Badge + Active Check */}
            <div className="relative z-10 flex items-center justify-between gap-1.5 p-3 sm:p-4">
              <span className="whitespace-nowrap rounded-full border border-gold-primary/40 bg-obsidian-bg/80 px-2 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.14em] text-gold-primary backdrop-blur-md sm:px-2.5 sm:text-[10px] sm:tracking-[0.18em]">
                Full Archive
              </span>
              {isAllActive ? (
                <span
                  aria-hidden="true"
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold-primary text-obsidian-bg shadow sm:h-6 sm:w-6"
                >
                  <Check className="h-3 w-3 stroke-[2.5] sm:h-3.5 sm:w-3.5" />
                </span>
              ) : null}
            </div>

            {/* Bottom Dark Scrim Editorial Title & Action */}
            <div className="relative z-10 mt-auto p-4 sm:p-5">
              <h2 className="font-serif text-lg font-normal leading-tight tracking-tight text-obsidian-text transition-colors group-hover:text-gold-primary sm:text-2xl">
                All Collections
              </h2>
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-obsidian-text/80 sm:text-xs">
                Every signature Extrait and Eau de Parfum crafted by Scentice.
              </p>

              <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-2.5 text-[9.5px] font-semibold uppercase tracking-[0.18em] sm:text-[10px]">
                <span
                  className={
                    isAllActive ? 'text-gold-primary' : 'text-obsidian-text/75'
                  }
                >
                  {isAllActive ? 'Active View' : 'Explore All'}
                </span>
                <ArrowRight
                  className={cn(
                    'h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1',
                    isAllActive ? 'text-gold-primary' : 'text-obsidian-text/75'
                  )}
                  aria-hidden="true"
                />
              </div>
            </div>
          </button>

          {/* Dynamic Collection Cards */}
          {collections.map((collection, index) => {
            const isActive = activeCollectionId === collection.id;
            const imageSrc =
              safeUrl(collection.image_url, {
                fallback: ALL_COLLECTIONS_IMAGE,
              }) || ALL_COLLECTIONS_IMAGE;

            return (
              <button
                key={collection.id}
                type="button"
                onClick={() =>
                  onSelectCollection(isActive ? null : collection.id)
                }
                aria-pressed={isActive}
                className={cn(
                  'group relative flex aspect-[4/5] w-full flex-col justify-between overflow-hidden rounded-2xl border text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-primary sm:aspect-[4/4.6]',
                  isActive
                    ? 'border-gold-primary bg-obsidian-card ring-2 ring-gold-primary/70 ring-offset-2 ring-offset-obsidian-bg shadow-[0_14px_34px_-14px_rgba(212,175,55,0.35)]'
                    : 'border-white/15 bg-obsidian-surface hover:border-gold-primary/60'
                )}
              >
                <img
                  src={imageSrc}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  className={cn(
                    'pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105',
                    isActive ? 'opacity-95' : 'opacity-85 group-hover:opacity-95'
                  )}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian-bg via-obsidian-bg/55 to-obsidian-bg/10"
                />

                {/* Top Floating Index Pill + Active Ring Indicator */}
                <div className="relative z-10 flex items-center justify-between gap-1.5 p-3 sm:p-4">
                  <span className="whitespace-nowrap rounded-full border border-white/20 bg-obsidian-bg/80 px-2 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.14em] text-gold-primary backdrop-blur-md sm:px-2.5 sm:text-[10px] sm:tracking-[0.18em]">
                    {formatSeriesIndex(index)}
                  </span>
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold-primary text-obsidian-bg shadow sm:h-6 sm:w-6"
                    >
                      <Check className="h-3 w-3 stroke-[2.5] sm:h-3.5 sm:w-3.5" />
                    </span>
                  ) : null}
                </div>

                {/* Bottom Dark Scrim Editorial Title & Action */}
                <div className="relative z-10 mt-auto p-4 sm:p-5">
                  <h2 className="font-serif text-lg font-normal leading-tight tracking-tight text-obsidian-text transition-colors group-hover:text-gold-primary sm:text-2xl">
                    {collection.name}
                  </h2>
                  <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-obsidian-text/80 sm:text-xs">
                    {collection.description}
                  </p>

                  <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-2.5 text-[9.5px] font-semibold uppercase tracking-[0.18em] sm:text-[10px]">
                    <span
                      className={
                        isActive ? 'text-gold-primary' : 'text-obsidian-text/75'
                      }
                    >
                      {isActive ? 'Selected Series' : 'Explore Series'}
                    </span>
                    <ArrowRight
                      className={cn(
                        'h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1',
                        isActive ? 'text-gold-primary' : 'text-obsidian-text/75'
                      )}
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {loadError ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-obsidian-surface px-4 py-2.5 text-xs text-obsidian-muted">
          <span>Could not refresh house collections ({loadError}).</span>
          <button
            type="button"
            onClick={() => setReloadToken((prev) => prev + 1)}
            className="font-semibold uppercase tracking-[0.18em] text-gold-primary hover:underline"
          >
            Retry
          </button>
        </div>
      ) : null}
    </section>
  );
}
