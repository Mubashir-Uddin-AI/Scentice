import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { ProductCard } from '@/components/common/ProductCard';
import { cn } from '@/lib/utils';
import type { PerfumeResponse } from '@/types/api';

const SCENT_TABS = ['All', 'Woody', 'Floral', 'Spicy', 'Citrus'] as const;
type ScentTab = (typeof SCENT_TABS)[number];

export interface CollectionGridSectionProps {
  content?: Record<string, unknown>;
  perfumes: PerfumeResponse[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

function readString(
  source: Record<string, unknown> | undefined,
  key: string,
  fallback: string
): string {
  const val = source?.[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

export function CollectionGridSection({
  content,
  perfumes,
  loading = false,
  error = null,
  onRetry,
}: CollectionGridSectionProps) {
  const [activeTab, setActiveTab] = useState<ScentTab>('All');

  const tagline = readString(content, 'tagline', 'THE COLLECTION');
  const title = readString(content, 'title', 'Signature Creations');
  const description = readString(
    content,
    'description',
    'Each 50ml flacon is an architectural study in rare botanicals, smoked woods, and long-wearing oil concentrations.'
  );
  const showFilters = content?.show_filters !== false;
  const maxItemsRaw = Number(content?.max_items);
  const maxItems =
    Number.isFinite(maxItemsRaw) && maxItemsRaw > 0 ? Math.floor(maxItemsRaw) : 8;

  const countsByGroup = useMemo(() => {
    const counts: Record<ScentTab, number> = {
      All: perfumes.length,
      Woody: 0,
      Floral: 0,
      Spicy: 0,
      Citrus: 0,
    };
    for (const item of perfumes) {
      const group = item.scent_group.trim().toLowerCase();
      if (group === 'woody') counts.Woody += 1;
      else if (group === 'floral') counts.Floral += 1;
      else if (group === 'spicy') counts.Spicy += 1;
      else if (group === 'citrus') counts.Citrus += 1;
    }
    return counts;
  }, [perfumes]);

  const visiblePerfumes = useMemo(() => {
    const filtered =
      activeTab === 'All'
        ? perfumes
        : perfumes.filter(
            (item) => item.scent_group.trim().toLowerCase() === activeTab.toLowerCase()
          );
    return filtered.slice(0, maxItems);
  }, [perfumes, activeTab, maxItems]);

  const catalogTarget =
    activeTab === 'All'
      ? '/collections'
      : `/collections?scent=${encodeURIComponent(activeTab)}`;

  return (
    <section
      id="collection"
      aria-labelledby="collection-grid-heading"
      className="border-b border-white/10 bg-obsidian-bg py-20 lg:py-24"
    >
      <div className="mx-auto max-w-container px-5 md:px-8 lg:px-20">
        {/* Section Header */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="eyebrow-label text-gold-primary">{tagline}</p>
            <h2
              id="collection-grid-heading"
              className="section-heading mt-3 text-obsidian-text"
            >
              {title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-obsidian-muted sm:text-base">
              {description}
            </p>
          </div>

          <Link
            to="/collections"
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-white/20 px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary lg:self-auto"
          >
            <span>Full Catalog</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Scent-Family Quick Tabs */}
        {showFilters ? (
          <div
            role="tablist"
            aria-label="Filter signature fragrances by scent family"
            className="mt-10 flex flex-wrap items-center gap-2 border-b border-white/15 pb-0 sm:gap-6"
          >
            {SCENT_TABS.map((tab) => {
              const isSelected = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    'relative flex items-center gap-2 border-b-2 px-2 pb-3.5 pt-2 text-xs font-semibold uppercase tracking-[0.18em] transition-colors',
                    isSelected
                      ? 'border-gold-primary text-gold-primary'
                      : 'border-transparent text-obsidian-muted hover:text-obsidian-text'
                  )}
                >
                  {isSelected ? (
                    <span aria-hidden="true" className="text-[9px] text-gold-primary">
                      ◆
                    </span>
                  ) : null}
                  <span>{tab}</span>
                  <span className="font-mono text-[10px] opacity-70">
                    ({countsByGroup[tab]})
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Content State */}
        {loading && perfumes.length === 0 ? (
          <div className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-[#121216]"
              >
                <div className="aspect-[4/5] w-full animate-pulse bg-obsidian-surface" />
                <div className="space-y-3 p-5">
                  <div className="mx-auto h-5 w-2/3 animate-pulse rounded bg-white/10" />
                  <div className="mx-auto h-3 w-1/2 animate-pulse rounded bg-white/10" />
                  <div className="h-10 w-full animate-pulse rounded-xl bg-white/10" />
                </div>
              </div>
            ))}
          </div>
        ) : error && perfumes.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-white/15 bg-obsidian-card p-10 text-center">
            <p className="font-serif text-2xl text-obsidian-text">
              Unable to Load Fragrance Showcase
            </p>
            <p className="mt-2 text-sm text-obsidian-muted">{error}</p>
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gold-primary px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-bg hover:bg-gold-hover"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry Catalog</span>
              </button>
            ) : null}
          </div>
        ) : visiblePerfumes.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-white/15 bg-obsidian-card p-10 text-center">
            <p className="font-serif text-2xl text-obsidian-text">
              No {activeTab} Fragrances Available
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('All')}
              className="mt-5 rounded-xl border border-gold-primary px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold-primary hover:bg-gold-primary hover:text-obsidian-bg"
            >
              Show All Creations
            </button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {visiblePerfumes.map((perfume, index) => (
              <ProductCard
                key={perfume.id}
                perfume={perfume}
                priorityImage={index < 4}
              />
            ))}
          </div>
        )}

        {/* Footer CTA to /collections */}
        <div className="mt-12 flex flex-col items-center justify-center gap-3 text-center">
          <Link
            to={catalogTarget}
            className="inline-flex items-center gap-3 rounded-xl border border-gold-primary/40 bg-[#121216] px-8 py-4 text-xs font-semibold uppercase tracking-[0.2em] text-obsidian-text transition-colors hover:border-gold-primary hover:bg-gold-primary hover:text-obsidian-bg"
          >
            <span>
              {activeTab === 'All'
                ? 'Explore All Creations & Filters'
                : `Explore ${activeTab} Collection`}
            </span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
