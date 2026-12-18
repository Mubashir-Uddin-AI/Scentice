import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CatalogFacetPanel,
  DEFAULT_MAX_PRICE,
  DEFAULT_MIN_PRICE,
  SCENT_GROUPS,
  createDefaultFilters,
  type CatalogFilterState,
  type PerformanceTier,
  type SeasonFilter,
} from '@/components/catalog/CatalogFacetPanel';
import { CollectionStrip } from '@/components/catalog/CollectionStrip';
import { MobileFilterSheet } from '@/components/catalog/MobileFilterSheet';
import { ProductCard } from '@/components/common/ProductCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ApiError, fetchPerfumes, searchPerfumes } from '@/lib/api';
import { getPerfumeMetadata } from '@/lib/metadata';
import { cn, formatPKR } from '@/lib/utils';
import type {
  CollectionResponse,
  PerfumeQueryParams,
  PerfumeResponse,
  ScentGroup,
} from '@/types/api';

type CatalogSortOption =
  | 'featured'
  | 'price_asc'
  | 'price_desc'
  | 'rating'
  | 'name'
  | 'newest';

const SORT_OPTIONS: ReadonlyArray<{
  value: CatalogSortOption;
  label: string;
}> = [
  { value: 'featured', label: 'Featured' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top Rated' },
  { value: 'name', label: 'Name: A–Z' },
  { value: 'newest', label: 'Newest' },
];

const SEARCH_DEBOUNCE_MS = 300;
const MAX_SEARCH_LENGTH = 100;

function parseScentGroupParam(raw: string | null): ScentGroup | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  return (
    SCENT_GROUPS.find((group) => group.toLowerCase() === normalized) ?? null
  );
}

function parseCollectionParam(
  raw: string | null,
  collections: CollectionResponse[]
): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (Number.isInteger(parsed) && parsed > 0) {
    return parsed;
  }
  const byName = collections.find(
    (item) => item.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
  return byName ? byName.id : null;
}

function sortPerfumesClient(
  list: PerfumeResponse[],
  sortBy: CatalogSortOption
): PerfumeResponse[] {
  const copy = [...list];
  switch (sortBy) {
    case 'price_asc':
      return copy.sort((a, b) => a.price_pkr - b.price_pkr || a.id - b.id);
    case 'price_desc':
      return copy.sort((a, b) => b.price_pkr - a.price_pkr || a.id - b.id);
    case 'rating':
      return copy.sort((a, b) => {
        const ratingDiff =
          Number(b.average_rating ?? 0) - Number(a.average_rating ?? 0);
        if (ratingDiff !== 0) return ratingDiff;
        const countDiff =
          Number(b.reviews_count ?? 0) - Number(a.reviews_count ?? 0);
        if (countDiff !== 0) return countDiff;
        return a.id - b.id;
      });
    case 'name':
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case 'newest':
      return copy.sort((a, b) => b.id - a.id);
    case 'featured':
    default:
      return copy;
  }
}

export function CollectionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [collections, setCollections] = useState<CollectionResponse[]>([]);
  const [collectionsSettled, setCollectionsSettled] = useState(false);

  const urlCollectionParam = searchParams.get('collection');
  const urlScentParam = searchParams.get('scent');
  const urlQueryParam = (searchParams.get('q') ?? '').slice(0, MAX_SEARCH_LENGTH);

  const activeCollectionId = useMemo(
    () => parseCollectionParam(urlCollectionParam, collections),
    [urlCollectionParam, collections]
  );

  const isResolvingNamedCollection = useMemo(() => {
    if (!urlCollectionParam || collectionsSettled) return false;
    const trimmed = urlCollectionParam.trim();
    if (!trimmed) return false;
    const numeric = Number(trimmed);
    return !(Number.isInteger(numeric) && numeric > 0);
  }, [urlCollectionParam, collectionsSettled]);

  const activeScentGroup = useMemo(
    () => parseScentGroupParam(urlScentParam),
    [urlScentParam]
  );

  const [localFilters, setLocalFilters] = useState<{
    intensity: string | null;
    minPrice: number;
    maxPrice: number;
    performanceTier: PerformanceTier;
    season: SeasonFilter;
    inStockOnly: boolean;
  }>({
    intensity: null,
    minPrice: DEFAULT_MIN_PRICE,
    maxPrice: DEFAULT_MAX_PRICE,
    performanceTier: 'all',
    season: 'all',
    inStockOnly: false,
  });

  const [sortBy, setSortBy] = useState<CatalogSortOption>('featured');
  const [searchInput, setSearchInput] = useState<string>(urlQueryParam);
  const [debouncedQuery, setDebouncedQuery] = useState<string>(
    urlQueryParam.trim()
  );

  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const [rawPerfumes, setRawPerfumes] = useState<PerfumeResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);

  const prevUrlQueryRef = useRef<string>(urlQueryParam);
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;
  const fetchSeqRef = useRef(0);

  // Sync external URL ?q= changes (e.g., navigation links or browser back/forward)
  useEffect(() => {
    if (urlQueryParam !== prevUrlQueryRef.current) {
      prevUrlQueryRef.current = urlQueryParam;
      setSearchInput(urlQueryParam);
      setDebouncedQuery(urlQueryParam.trim());
    }
  }, [urlQueryParam]);

  // Debounce search input (300ms) and sync ?q= in URL without resetting on unrelated filter changes
  useEffect(() => {
    const trimmed = searchInput.trim().slice(0, MAX_SEARCH_LENGTH);
    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed);

      const currentParams = searchParamsRef.current;
      const currentUrlQ = (currentParams.get('q') ?? '').trim();
      if (trimmed !== currentUrlQ) {
        const next = new URLSearchParams(currentParams);
        if (trimmed) {
          next.set('q', trimmed);
        } else {
          next.delete('q');
        }
        prevUrlQueryRef.current = trimmed;
        setSearchParams(next, { replace: true });
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput, setSearchParams]);

  const filters: CatalogFilterState = useMemo(
    () => ({
      scentGroup: activeScentGroup,
      intensity: localFilters.intensity,
      collectionId: activeCollectionId,
      minPrice: localFilters.minPrice,
      maxPrice: localFilters.maxPrice,
      performanceTier: localFilters.performanceTier,
      season: localFilters.season,
      inStockOnly: localFilters.inStockOnly,
    }),
    [activeScentGroup, activeCollectionId, localFilters]
  );

  const updateUrlParams = useCallback(
    (patch: {
      collection?: number | null;
      scent?: ScentGroup | null;
      q?: string;
    }) => {
      const next = new URLSearchParams(searchParams);
      if ('collection' in patch) {
        if (patch.collection !== null && patch.collection !== undefined) {
          next.set('collection', String(patch.collection));
        } else {
          next.delete('collection');
        }
      }
      if ('scent' in patch) {
        if (patch.scent) {
          next.set('scent', patch.scent);
        } else {
          next.delete('scent');
        }
      }
      if ('q' in patch) {
        const cleaned = (patch.q ?? '').trim();
        if (cleaned) {
          next.set('q', cleaned);
        } else {
          next.delete('q');
        }
        prevUrlQueryRef.current = cleaned;
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const handleSelectCollection = useCallback(
    (collectionId: number | null) => {
      updateUrlParams({ collection: collectionId });
    },
    [updateUrlParams]
  );

  const handleUpdateFilters = useCallback(
    (patch: Partial<CatalogFilterState>) => {
      if ('collectionId' in patch || 'scentGroup' in patch) {
        updateUrlParams({
          ...('collectionId' in patch
            ? { collection: patch.collectionId ?? null }
            : {}),
          ...('scentGroup' in patch
            ? { scent: patch.scentGroup ?? null }
            : {}),
        });
      }

      setLocalFilters((prev) => ({
        intensity: 'intensity' in patch ? (patch.intensity ?? null) : prev.intensity,
        minPrice:
          'minPrice' in patch && patch.minPrice !== undefined
            ? patch.minPrice
            : prev.minPrice,
        maxPrice:
          'maxPrice' in patch && patch.maxPrice !== undefined
            ? patch.maxPrice
            : prev.maxPrice,
        performanceTier:
          'performanceTier' in patch && patch.performanceTier !== undefined
            ? patch.performanceTier
            : prev.performanceTier,
        season:
          'season' in patch && patch.season !== undefined
            ? patch.season
            : prev.season,
        inStockOnly:
          'inStockOnly' in patch && patch.inStockOnly !== undefined
            ? patch.inStockOnly
            : prev.inStockOnly,
      }));
    },
    [updateUrlParams]
  );

  const handleClearSearch = useCallback(() => {
    setSearchInput('');
    setDebouncedQuery('');
    updateUrlParams({ q: '' });
  }, [updateUrlParams]);

  const handleResetFilters = useCallback(() => {
    const defaults = createDefaultFilters();
    setLocalFilters({
      intensity: defaults.intensity,
      minPrice: defaults.minPrice,
      maxPrice: defaults.maxPrice,
      performanceTier: defaults.performanceTier,
      season: defaults.season,
      inStockOnly: defaults.inStockOnly,
    });
    setSortBy('featured');
    setSearchInput('');
    setDebouncedQuery('');
    updateUrlParams({ collection: null, scent: null, q: '' });
  }, [updateUrlParams]);

  const handleCollectionsLoaded = useCallback(
    (loaded: CollectionResponse[]) => {
      setCollections(loaded);
    },
    []
  );

  const handleCollectionsSettled = useCallback(() => {
    setCollectionsSettled(true);
  }, []);

  // Fetch catalog via fetchPerfumes() or searchPerfumes(q) when query non-empty
  useEffect(() => {
    if (isResolvingNamedCollection) {
      setIsLoading(true);
      return;
    }

    const seq = ++fetchSeqRef.current;
    setIsLoading(true);
    setErrorMessage(null);

    const hasSearchQuery = debouncedQuery.length > 0;

    const queryPromise = hasSearchQuery
      ? searchPerfumes(debouncedQuery)
      : (() => {
          const params: PerfumeQueryParams = { limit: 100 };
          if (activeScentGroup) params.scent_group = activeScentGroup;
          if (localFilters.intensity) params.intensity = localFilters.intensity;
          if (activeCollectionId !== null) {
            params.collection_id = activeCollectionId;
          }
          if (localFilters.minPrice > DEFAULT_MIN_PRICE) {
            params.min_price = localFilters.minPrice;
          }
          if (localFilters.maxPrice < DEFAULT_MAX_PRICE) {
            params.max_price = localFilters.maxPrice;
          }
          if (sortBy !== 'featured' && sortBy !== 'rating') {
            params.sort_by = sortBy;
          }
          return fetchPerfumes(params);
        })();

    queryPromise
      .then((results) => {
        if (fetchSeqRef.current !== seq) return;
        setRawPerfumes(results);
      })
      .catch((err: unknown) => {
        if (fetchSeqRef.current !== seq) return;
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Unable to load fragrance catalog.';
        setErrorMessage(message);
      })
      .finally(() => {
        if (fetchSeqRef.current === seq) {
          setIsLoading(false);
        }
      });
  }, [
    isResolvingNamedCollection,
    debouncedQuery,
    activeScentGroup,
    activeCollectionId,
    localFilters.intensity,
    localFilters.minPrice,
    localFilters.maxPrice,
    sortBy,
    retryCounter,
  ]);

  // Apply client-side refinement facets (and server facets when in search mode) + client sort
  const displayedPerfumes = useMemo(() => {
    const isSearchMode = debouncedQuery.length > 0;

    const filtered = rawPerfumes.filter((perfume) => {
      // When using searchPerfumes(q), backend doesn't accept facet params, so enforce them here
      if (isSearchMode) {
        if (
          activeScentGroup &&
          perfume.scent_group.toLowerCase() !== activeScentGroup.toLowerCase()
        ) {
          return false;
        }
        if (
          localFilters.intensity &&
          perfume.intensity.toLowerCase() !==
            localFilters.intensity.toLowerCase()
        ) {
          return false;
        }
        if (
          activeCollectionId !== null &&
          perfume.collection_id !== activeCollectionId
        ) {
          return false;
        }
        if (
          localFilters.minPrice > DEFAULT_MIN_PRICE &&
          perfume.price_pkr < localFilters.minPrice
        ) {
          return false;
        }
        if (
          localFilters.maxPrice < DEFAULT_MAX_PRICE &&
          perfume.price_pkr > localFilters.maxPrice
        ) {
          return false;
        }
      }

      // Client-side Performance Tier
      if (localFilters.performanceTier === 'beast') {
        if (perfume.longevity_rating < 9) return false;
      } else if (localFilters.performanceTier === 'long') {
        if (perfume.longevity_rating < 7 || perfume.longevity_rating > 8) {
          return false;
        }
      }

      // Client-side Season (from getPerfumeMetadata)
      if (localFilters.season !== 'all') {
        const meta = getPerfumeMetadata(perfume);
        if (meta.season !== localFilters.season) {
          return false;
        }
      }

      // Client-side Availability
      if (localFilters.inStockOnly && perfume.stock_quantity <= 0) {
        return false;
      }

      return true;
    });

    // Apply client-side sort for 'rating' (always) or all sorts when searching
    if (sortBy === 'rating' || isSearchMode) {
      return sortPerfumesClient(filtered, sortBy);
    }
    return filtered;
  }, [
    rawPerfumes,
    debouncedQuery,
    activeScentGroup,
    activeCollectionId,
    localFilters,
    sortBy,
  ]);

  const activeCollection = useMemo(
    () =>
      activeCollectionId !== null
        ? collections.find((item) => item.id === activeCollectionId) ?? null
        : null,
    [activeCollectionId, collections]
  );

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> =
      [];

    if (debouncedQuery) {
      chips.push({
        key: 'q',
        label: `Search: "${debouncedQuery}"`,
        onRemove: handleClearSearch,
      });
    }
    if (activeCollectionId !== null) {
      chips.push({
        key: 'collection',
        label: `Collection: ${activeCollection?.name ?? `#${activeCollectionId}`}`,
        onRemove: () => handleUpdateFilters({ collectionId: null }),
      });
    }
    if (activeScentGroup) {
      chips.push({
        key: 'scent',
        label: `Scent: ${activeScentGroup}`,
        onRemove: () => handleUpdateFilters({ scentGroup: null }),
      });
    }
    if (localFilters.intensity) {
      chips.push({
        key: 'intensity',
        label: localFilters.intensity,
        onRemove: () => handleUpdateFilters({ intensity: null }),
      });
    }
    if (
      localFilters.minPrice > DEFAULT_MIN_PRICE ||
      localFilters.maxPrice < DEFAULT_MAX_PRICE
    ) {
      const maxLabel =
        localFilters.maxPrice >= DEFAULT_MAX_PRICE
          ? `${formatPKR(DEFAULT_MAX_PRICE)}+`
          : formatPKR(localFilters.maxPrice);
      chips.push({
        key: 'price',
        label: `${formatPKR(localFilters.minPrice)} – ${maxLabel}`,
        onRemove: () =>
          handleUpdateFilters({
            minPrice: DEFAULT_MIN_PRICE,
            maxPrice: DEFAULT_MAX_PRICE,
          }),
      });
    }
    if (localFilters.performanceTier !== 'all') {
      chips.push({
        key: 'performance',
        label:
          localFilters.performanceTier === 'beast'
            ? 'Beast Mode 9+'
            : 'Long Lasting 7–8',
        onRemove: () => handleUpdateFilters({ performanceTier: 'all' }),
      });
    }
    if (localFilters.season !== 'all') {
      chips.push({
        key: 'season',
        label: `Season: ${localFilters.season}`,
        onRemove: () => handleUpdateFilters({ season: 'all' }),
      });
    }
    if (localFilters.inStockOnly) {
      chips.push({
        key: 'stock',
        label: 'In Stock Only',
        onRemove: () => handleUpdateFilters({ inStockOnly: false }),
      });
    }

    return chips;
  }, [
    debouncedQuery,
    activeCollectionId,
    activeCollection,
    activeScentGroup,
    localFilters,
    handleClearSearch,
    handleUpdateFilters,
  ]);

  // Count facets excluding search query for filter badge indicators
  const activeFacetCount = useMemo(() => {
    let count = 0;
    if (activeCollectionId !== null) count += 1;
    if (activeScentGroup) count += 1;
    if (localFilters.intensity) count += 1;
    if (
      localFilters.minPrice > DEFAULT_MIN_PRICE ||
      localFilters.maxPrice < DEFAULT_MAX_PRICE
    ) {
      count += 1;
    }
    if (localFilters.performanceTier !== 'all') count += 1;
    if (localFilters.season !== 'all') count += 1;
    if (localFilters.inStockOnly) count += 1;
    return count;
  }, [activeCollectionId, activeScentGroup, localFilters]);

  return (
    <div className="surface-obsidian min-h-screen bg-obsidian-bg pb-20 text-obsidian-text">
      {/* Editorial Header & Top Collection Story Strip */}
      <header className="border-b border-white/10 bg-obsidian-surface/60 pt-10 pb-8 sm:pt-12 sm:pb-10">
        <div className="mx-auto max-w-container px-5 md:px-8 lg:px-20">
          <div className="max-w-3xl">
            <span className="eyebrow-label text-gold-primary">
              Scentice Olfactory Archive
            </span>
            <h1 className="section-heading mt-2.5 text-obsidian-text">
              {activeCollection
                ? activeCollection.name
                : 'The Fragrance Collection'}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-obsidian-muted sm:text-base">
              {activeCollection
                ? activeCollection.description
                : 'Explore original 50ml Eau de Parfum and Extrait de Parfum creations—architecturally blended for lasting presence across Pakistani seasons.'}
            </p>
          </div>

          <CollectionStrip
            activeCollectionId={activeCollectionId}
            onSelectCollection={handleSelectCollection}
            onCollectionsLoaded={handleCollectionsLoaded}
            onSettled={handleCollectionsSettled}
            className="mt-8"
          />
        </div>
      </header>

      {/* Sticky Toolbar (Mobile z-30 below h-20 header) */}
      <section
        aria-label="Catalog controls"
        className="sticky top-20 z-30 border-b border-white/10 bg-obsidian-bg/95 backdrop-blur-md lg:static lg:bg-obsidian-bg lg:backdrop-blur-none"
      >
        <div className="mx-auto max-w-container px-5 py-3 md:px-8 lg:px-20 lg:py-5">
          <div className="flex flex-wrap items-center gap-2.5 lg:flex-nowrap lg:gap-4">
            {/* 1. Filter Trigger: Toggle Sidebar (Desktop) / Filter Sheet (Mobile) */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsDesktopSidebarOpen((prev) => !prev)}
              aria-expanded={isDesktopSidebarOpen}
              className="hidden h-10 shrink-0 gap-2 border-white/20 bg-obsidian-surface px-4 text-obsidian-text hover:border-gold-primary hover:text-gold-primary lg:order-1 lg:inline-flex"
            >
              {isDesktopSidebarOpen ? (
                <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isDesktopSidebarOpen ? 'Hide Filters' : 'Toggle Filters'}
              </span>
              {activeFacetCount > 0 ? (
                <span className="ml-0.5 rounded-full bg-gold-primary px-1.5 py-0.5 font-mono text-[10px] leading-none text-obsidian-bg">
                  {activeFacetCount}
                </span>
              ) : null}
            </Button>

            <div className="shrink-0 lg:hidden">
              <MobileFilterSheet
                open={isMobileFilterOpen}
                onOpenChange={setIsMobileFilterOpen}
                filters={filters}
                collections={collections}
                activeFilterCount={activeFacetCount}
                resultCount={displayedPerfumes.length}
                onUpdateFilters={handleUpdateFilters}
                onResetFilters={handleResetFilters}
              />
            </div>

            {/* 2. Sort Dropdown (Mobile Row 1 flex-1 / Desktop Order 4 right-aligned) */}
            <div className="min-w-0 flex-1 lg:order-4 lg:w-52 lg:flex-none">
              <Select
                value={sortBy}
                onValueChange={(value) => setSortBy(value as CatalogSortOption)}
              >
                <SelectTrigger
                  aria-label="Sort fragrances"
                  className="h-10 border-white/20 bg-obsidian-surface text-xs uppercase tracking-[0.12em] text-obsidian-text"
                >
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent className="surface-obsidian border-obsidian-gold bg-obsidian-surface text-obsidian-text">
                  {SORT_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Force deterministic 2-row wrap on mobile (< lg) */}
            <div className="h-0 basis-full lg:hidden" aria-hidden="true" />

            {/* 3. Debounced Search Input (Mobile Row 2 flex-1 / Desktop Order 3) */}
            <div className="relative min-w-0 flex-1 lg:order-3 lg:w-80 lg:flex-none">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-obsidian-muted"
                aria-hidden="true"
              />
              <Input
                type="search"
                maxLength={MAX_SEARCH_LENGTH}
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search scents, notes, oud..."
                aria-label="Search fragrances by name, scent family, or notes"
                className="h-10 border-white/20 bg-obsidian-surface pl-10 pr-9 text-sm text-obsidian-text placeholder:text-obsidian-muted focus-visible:border-gold-primary"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Clear search query"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-obsidian-muted transition-colors hover:text-gold-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {/* 4. Result Count (Mobile Row 2 right / Desktop Order 2 left) */}
            <div
              className="shrink-0 whitespace-nowrap text-right text-[11px] font-semibold uppercase tracking-[0.16em] text-obsidian-muted lg:order-2 lg:mr-auto lg:pl-2 lg:text-left"
              aria-live="polite"
            >
              {isLoading ? (
                <span>Loading…</span>
              ) : (
                <span>
                  <span className="font-mono text-obsidian-text">
                    {displayedPerfumes.length}
                  </span>{' '}
                  {displayedPerfumes.length === 1 ? 'Creation' : 'Creations'}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Active Filter Chips (non-sticky so mobile viewport stays open) */}
      {activeFilterChips.length > 0 ? (
        <div className="border-b border-white/10 bg-obsidian-surface/40">
          <div className="mx-auto flex max-w-container flex-wrap items-center gap-2 px-5 py-3 md:px-8 lg:px-20">
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-obsidian-muted">
              Active:
            </span>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                className="inline-flex items-center gap-1.5 rounded-full border border-gold-primary/40 bg-obsidian-card px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-primary transition-colors hover:border-gold-primary hover:bg-gold-primary/10"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={handleResetFilters}
              className="ml-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-obsidian-muted transition-colors hover:text-gold-primary"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset All
            </button>
          </div>
        </div>
      ) : null}

      {/* Main Catalog Split: Collapsible Desktop Facet Sidebar + Product Grid */}
      <section className="mx-auto max-w-container px-5 pt-6 md:px-8 lg:px-20 lg:pt-8">
        <div className="flex flex-col lg:flex-row lg:items-start lg:gap-8">
          {isDesktopSidebarOpen ? (
            <aside
              aria-label="Catalog filters"
              className="hidden w-72 shrink-0 lg:sticky lg:top-24 lg:block"
            >
              <CatalogFacetPanel
                filters={filters}
                collections={collections}
                activeFilterCount={activeFacetCount}
                onUpdateFilters={handleUpdateFilters}
                onResetFilters={handleResetFilters}
              />
            </aside>
          ) : null}

          <div className="min-w-0 flex-1">
            {isLoading ? (
              <div
                className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 lg:gap-6"
                aria-busy="true"
                aria-label="Loading fragrance catalog"
              >
                {Array.from({ length: 6 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-obsidian-card animate-pulse"
                  >
                    <div>
                      <div className="aspect-[4/5] w-full border-b border-white/10 bg-obsidian-surface" />
                      <div className="px-4 py-5 text-center sm:px-5">
                        <div className="mx-auto h-6 w-32 rounded bg-white/10" />
                        <div className="mx-auto mt-2 h-3 w-24 rounded bg-white/5" />
                        <div className="mx-auto mt-3 h-3 w-20 rounded bg-white/5" />
                        <div className="mt-4 border-t border-white/10 pt-3.5">
                          <div className="mx-auto h-3 w-40 rounded bg-white/5" />
                        </div>
                      </div>
                    </div>
                    <div className="m-3 mt-0 h-11 rounded-lg border border-white/10 bg-obsidian-surface" />
                  </div>
                ))}
              </div>
            ) : errorMessage ? (
              <div
                role="alert"
                className="rounded-2xl border border-red-400/30 bg-obsidian-surface px-6 py-14 text-center"
              >
                <span className="eyebrow-label text-status-error">
                  Catalog Unavailable
                </span>
                <h2 className="mt-2 font-serif text-2xl font-normal text-obsidian-text">
                  Unable to retrieve creations
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-obsidian-muted">
                  {errorMessage}
                </p>
                <Button
                  type="button"
                  variant="gold"
                  onClick={() => setRetryCounter((prev) => prev + 1)}
                  className="mt-6"
                >
                  Try Again
                </Button>
              </div>
            ) : displayedPerfumes.length === 0 ? (
              <div className="rounded-2xl border border-obsidian-gold bg-obsidian-surface px-6 py-16 text-center">
                <Sparkles
                  className="mx-auto h-6 w-6 text-gold-primary"
                  aria-hidden="true"
                />
                <span className="eyebrow-label mt-4 block text-gold-primary">
                  Zero Matches
                </span>
                <h2 className="mt-2 font-serif text-2xl font-normal text-obsidian-text sm:text-3xl">
                  No fragrances match these criteria
                </h2>
                <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-obsidian-muted">
                  {debouncedQuery
                    ? `We could not find any Scentice creations matching "${debouncedQuery}" with your active filters.`
                    : 'Try broadening your scent family, price range, or performance refinements to explore the full archive.'}
                </p>
                <Button
                  type="button"
                  variant="gold"
                  onClick={handleResetFilters}
                  className="mt-6 gap-2"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Filters
                </Button>
              </div>
            ) : (
              <div
                className={cn(
                  'grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 lg:gap-6'
                )}
              >
                {displayedPerfumes.map((perfume, index) => (
                  <ProductCard
                    key={perfume.id}
                    perfume={perfume}
                    priorityImage={index < 3}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default CollectionsPage;
