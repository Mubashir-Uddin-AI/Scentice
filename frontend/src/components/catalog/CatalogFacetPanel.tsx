import { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { cn, formatPKR } from '@/lib/utils';
import type { CollectionResponse, ScentGroup } from '@/types/api';

export type PerformanceTier = 'all' | 'beast' | 'long';

export type SeasonFilter =
  | 'all'
  | 'Winter Warm'
  | 'Autumn / Winter'
  | 'Spring / Summer'
  | 'Summer Fresh'
  | 'All Year Round';

export interface CatalogFilterState {
  scentGroup: ScentGroup | null;
  intensity: string | null;
  collectionId: number | null;
  minPrice: number;
  maxPrice: number;
  performanceTier: PerformanceTier;
  season: SeasonFilter;
  inStockOnly: boolean;
}

export const DEFAULT_MIN_PRICE = 0;
export const DEFAULT_MAX_PRICE = 10000;
export const PRICE_STEP = 100;

export const SCENT_GROUPS: ReadonlyArray<ScentGroup> = [
  'Woody',
  'Floral',
  'Spicy',
  'Citrus',
];

export const INTENSITY_OPTIONS: ReadonlyArray<string> = [
  'Eau de Parfum',
  'Extrait de Parfum',
];

export const PERFORMANCE_OPTIONS: ReadonlyArray<{
  value: PerformanceTier;
  label: string;
  hint: string;
}> = [
  { value: 'all', label: 'All Tiers', hint: 'Any longevity' },
  { value: 'beast', label: 'Beast Mode 9+', hint: '12h+ projection' },
  { value: 'long', label: 'Long Lasting 7–8', hint: '8–12h trail' },
];

export const SEASON_OPTIONS: ReadonlyArray<{
  value: SeasonFilter;
  label: string;
}> = [
  { value: 'all', label: 'All Seasons' },
  { value: 'Winter Warm', label: 'Winter Warm' },
  { value: 'Autumn / Winter', label: 'Autumn / Winter' },
  { value: 'Spring / Summer', label: 'Spring / Summer' },
  { value: 'Summer Fresh', label: 'Summer Fresh' },
  { value: 'All Year Round', label: 'All Year Round' },
];

export function createDefaultFilters(): CatalogFilterState {
  return {
    scentGroup: null,
    intensity: null,
    collectionId: null,
    minPrice: DEFAULT_MIN_PRICE,
    maxPrice: DEFAULT_MAX_PRICE,
    performanceTier: 'all',
    season: 'all',
    inStockOnly: false,
  };
}

export interface CatalogFacetPanelProps {
  filters: CatalogFilterState;
  collections: CollectionResponse[];
  activeFilterCount: number;
  onUpdateFilters: (patch: Partial<CatalogFilterState>) => void;
  onResetFilters: () => void;
  embedded?: boolean;
  className?: string;
}

interface FacetOptionRowProps {
  label: string;
  hint?: string;
  selected: boolean;
  onClick: () => void;
}

function FacetOptionRow({ label, hint, selected, onClick }: FacetOptionRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left transition-colors duration-200',
        selected
          ? 'border-gold-primary bg-obsidian-card text-obsidian-text'
          : 'border-white/10 bg-obsidian-surface/60 text-obsidian-muted hover:border-white/25 hover:text-obsidian-text'
      )}
    >
      <div className="min-w-0 pr-2">
        <span className="block truncate text-xs font-medium tracking-wide">
          {label}
        </span>
        {hint ? (
          <span className="mt-0.5 block text-[10px] uppercase tracking-[0.16em] text-obsidian-muted">
            {hint}
          </span>
        ) : null}
      </div>
      <span
        aria-hidden="true"
        className={cn(
          'flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border transition-colors',
          selected
            ? 'border-gold-primary bg-gold-primary text-obsidian-bg'
            : 'border-white/25 bg-transparent'
        )}
      >
        {selected ? <Check className="h-3 w-3 stroke-[2.5]" /> : null}
      </span>
    </button>
  );
}

export function CatalogFacetPanel({
  filters,
  collections,
  activeFilterCount,
  onUpdateFilters,
  onResetFilters,
  embedded = false,
  className,
}: CatalogFacetPanelProps) {
  const [draftRange, setDraftRange] = useState<[number, number]>([
    filters.minPrice,
    filters.maxPrice,
  ]);

  useEffect(() => {
    setDraftRange([filters.minPrice, filters.maxPrice]);
  }, [filters.minPrice, filters.maxPrice]);

  const handleSliderChange = (values: number[]) => {
    if (values.length !== 2) return;
    const min = Math.min(values[0], values[1]);
    const max = Math.max(values[0], values[1]);
    setDraftRange([min, max]);
  };

  const handleSliderCommit = (values: number[]) => {
    if (values.length !== 2) return;
    const min = Math.min(values[0], values[1]);
    const max = Math.max(values[0], values[1]);
    onUpdateFilters({ minPrice: min, maxPrice: max });
  };

  const isPriceFiltered =
    filters.minPrice > DEFAULT_MIN_PRICE ||
    filters.maxPrice < DEFAULT_MAX_PRICE;

  return (
    <div
      className={cn(
        embedded
          ? 'w-full'
          : 'rounded-2xl border border-white/15 bg-obsidian-surface p-5',
        className
      )}
    >
      {!embedded ? (
        <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <h2 className="font-serif text-xl font-normal tracking-tight text-obsidian-text">
              Refinements
            </h2>
            {activeFilterCount > 0 ? (
              <Badge variant="default" className="px-2 py-0.5 text-[10px]">
                {activeFilterCount}
              </Badge>
            ) : null}
          </div>
          {activeFilterCount > 0 ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-primary transition-colors hover:text-gold-hover"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset
            </button>
          ) : null}
        </div>
      ) : null}

      <Accordion
        type="multiple"
        defaultValue={[
          'scent',
          'intensity',
          'price',
          'performance',
          'season',
          'availability',
        ]}
        className="w-full"
      >
        {/* 1. Scent Family (Server Facet) */}
        <AccordionItem value="scent" className="border-white/10">
          <AccordionTrigger className="text-obsidian-text hover:text-gold-primary">
            Scent Family
          </AccordionTrigger>
          <AccordionContent>
            <div className="grid grid-cols-1 gap-2">
              <FacetOptionRow
                label="All Families"
                selected={filters.scentGroup === null}
                onClick={() => onUpdateFilters({ scentGroup: null })}
              />
              {SCENT_GROUPS.map((group) => {
                const isSelected = filters.scentGroup === group;
                return (
                  <FacetOptionRow
                    key={group}
                    label={group}
                    selected={isSelected}
                    onClick={() =>
                      onUpdateFilters({
                        scentGroup: isSelected ? null : group,
                      })
                    }
                  />
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 2. Concentration / Intensity (Server Facet) */}
        <AccordionItem value="intensity" className="border-white/10">
          <AccordionTrigger className="text-obsidian-text hover:text-gold-primary">
            Concentration
          </AccordionTrigger>
          <AccordionContent>
            <div className="grid grid-cols-1 gap-2">
              <FacetOptionRow
                label="All Concentrations"
                selected={filters.intensity === null}
                onClick={() => onUpdateFilters({ intensity: null })}
              />
              {INTENSITY_OPTIONS.map((option) => {
                const isSelected = filters.intensity === option;
                return (
                  <FacetOptionRow
                    key={option}
                    label={option}
                    selected={isSelected}
                    onClick={() =>
                      onUpdateFilters({
                        intensity: isSelected ? null : option,
                      })
                    }
                  />
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 3. Collection (Server Facet — synced with CollectionStrip) */}
        {collections.length > 0 ? (
          <AccordionItem value="collection" className="border-white/10">
            <AccordionTrigger className="text-obsidian-text hover:text-gold-primary">
              Collection
            </AccordionTrigger>
            <AccordionContent>
              <div className="grid grid-cols-1 gap-2">
                <FacetOptionRow
                  label="All Collections"
                  selected={filters.collectionId === null}
                  onClick={() => onUpdateFilters({ collectionId: null })}
                />
                {collections.map((collection) => {
                  const isSelected = filters.collectionId === collection.id;
                  return (
                    <FacetOptionRow
                      key={collection.id}
                      label={collection.name}
                      selected={isSelected}
                      onClick={() =>
                        onUpdateFilters({
                          collectionId: isSelected ? null : collection.id,
                        })
                      }
                    />
                  );
                })}
              </div>
            </AccordionContent>
          </AccordionItem>
        ) : null}

        {/* 4. Price Range PKR (Server Facet) */}
        <AccordionItem value="price" className="border-white/10">
          <AccordionTrigger className="text-obsidian-text hover:text-gold-primary">
            Price Range
          </AccordionTrigger>
          <AccordionContent>
            <div className="space-y-4 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-obsidian-text">
                  {formatPKR(draftRange[0])}
                </span>
                <span className="text-obsidian-muted">—</span>
                <span className="font-mono text-obsidian-text">
                  {draftRange[1] >= DEFAULT_MAX_PRICE
                    ? `${formatPKR(DEFAULT_MAX_PRICE)}+`
                    : formatPKR(draftRange[1])}
                </span>
              </div>

              <Slider
                min={DEFAULT_MIN_PRICE}
                max={DEFAULT_MAX_PRICE}
                step={PRICE_STEP}
                value={draftRange}
                onValueChange={handleSliderChange}
                onValueCommit={handleSliderCommit}
                aria-label="Filter by price range in PKR"
              />

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: '≤ 3,000', min: 0, max: 3000 },
                  { label: '3k – 4k', min: 3000, max: 4000 },
                  { label: '4,000+', min: 4000, max: DEFAULT_MAX_PRICE },
                ].map((preset) => {
                  const isPresetActive =
                    filters.minPrice === preset.min &&
                    filters.maxPrice === preset.max;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onUpdateFilters(
                          isPresetActive
                            ? {
                                minPrice: DEFAULT_MIN_PRICE,
                                maxPrice: DEFAULT_MAX_PRICE,
                              }
                            : { minPrice: preset.min, maxPrice: preset.max }
                        )
                      }
                      aria-pressed={isPresetActive}
                      className={cn(
                        'border px-2 py-1.5 font-mono text-[11px] transition-colors',
                        isPresetActive
                          ? 'border-gold-primary bg-obsidian-card text-gold-primary'
                          : 'border-white/10 bg-obsidian-bg/60 text-obsidian-muted hover:border-white/25 hover:text-obsidian-text'
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {isPriceFiltered ? (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateFilters({
                      minPrice: DEFAULT_MIN_PRICE,
                      maxPrice: DEFAULT_MAX_PRICE,
                    })
                  }
                  className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-primary hover:underline"
                >
                  Clear Price Range
                </button>
              ) : null}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 5. Performance Tier (Client Refinement) */}
        <AccordionItem value="performance" className="border-white/10">
          <AccordionTrigger className="text-obsidian-text hover:text-gold-primary">
            Performance Tier
          </AccordionTrigger>
          <AccordionContent>
            <div className="grid grid-cols-1 gap-2">
              {PERFORMANCE_OPTIONS.map((option) => {
                const isSelected = filters.performanceTier === option.value;
                return (
                  <FacetOptionRow
                    key={option.value}
                    label={option.label}
                    hint={option.hint}
                    selected={isSelected}
                    onClick={() =>
                      onUpdateFilters({
                        performanceTier:
                          isSelected && option.value !== 'all'
                            ? 'all'
                            : option.value,
                      })
                    }
                  />
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 6. Climate & Season (Client Refinement from metadata) */}
        <AccordionItem value="season" className="border-white/10">
          <AccordionTrigger className="text-obsidian-text hover:text-gold-primary">
            Season & Climate
          </AccordionTrigger>
          <AccordionContent>
            <div className="grid grid-cols-1 gap-2">
              {SEASON_OPTIONS.map((option) => {
                const isSelected = filters.season === option.value;
                return (
                  <FacetOptionRow
                    key={option.value}
                    label={option.label}
                    selected={isSelected}
                    onClick={() =>
                      onUpdateFilters({
                        season:
                          isSelected && option.value !== 'all'
                            ? 'all'
                            : option.value,
                      })
                    }
                  />
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* 7. Availability (Client Refinement) */}
        <AccordionItem value="availability" className="border-b-0">
          <AccordionTrigger className="text-obsidian-text hover:text-gold-primary">
            Availability
          </AccordionTrigger>
          <AccordionContent>
            <FacetOptionRow
              label="In Stock Only"
              hint="Ready for immediate dispatch"
              selected={filters.inStockOnly}
              onClick={() =>
                onUpdateFilters({ inStockOnly: !filters.inStockOnly })
              }
            />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
