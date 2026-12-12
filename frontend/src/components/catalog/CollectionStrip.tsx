import { useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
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

const ALL_COLLECTIONS_IMAGE = '/static/images/collection_lineup.png';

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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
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
            className="text-[11px] font-semibold uppercase tracking-[0.18em] text-obsidian-muted transition-colors hover:text-gold-primary"
          >
            View All Collections
          </button>
        ) : null}
      </div>

      {isLoading ? (
        <div
          className="flex gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:pb-0"
          aria-busy="true"
          aria-label="Loading collections"
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-36 min-w-[240px] shrink-0 animate-pulse border border-white/10 bg-obsidian-card p-5 lg:min-w-0"
            >
              <div className="h-2.5 w-20 bg-white/10" />
              <div className="mt-3 h-6 w-36 bg-white/10" />
              <div className="mt-3 h-3 w-full bg-white/5" />
              <div className="mt-1.5 h-3 w-4/5 bg-white/5" />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:pb-0">
          {/* All Collections Reset Card */}
          <button
            type="button"
            onClick={() => onSelectCollection(null)}
            aria-pressed={isAllActive}
            className={cn(
              'group relative flex min-h-[144px] min-w-[235px] shrink-0 snap-start flex-col justify-between overflow-hidden border p-5 text-left transition-all duration-300 lg:min-w-0',
              isAllActive
                ? 'border-gold-primary bg-obsidian-card shadow-[inset_0_2px_0_0_#D4AF37]'
                : 'border-white/15 bg-obsidian-surface hover:border-gold-primary/50'
            )}
          >
            <img
              src={ALL_COLLECTIONS_IMAGE}
              alt=""
              aria-hidden="true"
              loading="lazy"
              className={cn(
                'pointer-events-none absolute inset-0 h-full w-full object-cover transition-all duration-700',
                isAllActive
                  ? 'opacity-25 scale-105'
                  : 'opacity-15 group-hover:opacity-25 group-hover:scale-105'
              )}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian-bg via-obsidian-bg/85 to-obsidian-bg/65"
            />

            <div className="relative z-10">
              <span
                className={cn(
                  'block text-[10px] font-semibold uppercase tracking-[0.22em]',
                  isAllActive ? 'text-gold-primary' : 'text-obsidian-muted'
                )}
              >
                Full Archive
              </span>
              <h2 className="mt-1.5 font-serif text-xl font-normal tracking-tight text-obsidian-text transition-colors group-hover:text-gold-primary">
                All Collections
              </h2>
              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-obsidian-muted">
                Every signature Extrait and Eau de Parfum crafted by Scentice.
              </p>
            </div>

            <div className="relative z-10 mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[10px] font-semibold uppercase tracking-[0.2em]">
              <span
                className={
                  isAllActive ? 'text-gold-primary' : 'text-obsidian-muted'
                }
              >
                {isAllActive ? 'Active View' : 'Reset Selection'}
              </span>
              <ArrowRight
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5',
                  isAllActive ? 'text-gold-primary' : 'text-obsidian-muted'
                )}
                aria-hidden="true"
              />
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
                  'group relative flex min-h-[144px] min-w-[245px] shrink-0 snap-start flex-col justify-between overflow-hidden border p-5 text-left transition-all duration-300 lg:min-w-0',
                  isActive
                    ? 'border-gold-primary bg-obsidian-card shadow-[inset_0_2px_0_0_#D4AF37]'
                    : 'border-white/15 bg-obsidian-surface hover:border-gold-primary/50'
                )}
              >
                <img
                  src={imageSrc}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  className={cn(
                    'pointer-events-none absolute inset-0 h-full w-full object-cover transition-all duration-700',
                    isActive
                      ? 'opacity-30 scale-105'
                      : 'opacity-15 group-hover:opacity-25 group-hover:scale-105'
                  )}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian-bg via-obsidian-bg/85 to-obsidian-bg/65"
                />

                <div className="relative z-10">
                  <span
                    className={cn(
                      'block text-[10px] font-semibold uppercase tracking-[0.22em]',
                      isActive ? 'text-gold-primary' : 'text-obsidian-muted'
                    )}
                  >
                    {formatSeriesIndex(index)}
                  </span>
                  <h2 className="mt-1.5 font-serif text-xl font-normal tracking-tight text-obsidian-text transition-colors group-hover:text-gold-primary">
                    {collection.name}
                  </h2>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-obsidian-muted">
                    {collection.description}
                  </p>
                </div>

                <div className="relative z-10 mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[10px] font-semibold uppercase tracking-[0.2em]">
                  <span
                    className={
                      isActive ? 'text-gold-primary' : 'text-obsidian-muted'
                    }
                  >
                    {isActive ? 'Selected Series' : 'Filter Series'}
                  </span>
                  <ArrowRight
                    className={cn(
                      'h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5',
                      isActive ? 'text-gold-primary' : 'text-obsidian-muted'
                    )}
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {loadError ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border border-white/15 bg-obsidian-surface px-4 py-2.5 text-xs text-obsidian-muted">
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
