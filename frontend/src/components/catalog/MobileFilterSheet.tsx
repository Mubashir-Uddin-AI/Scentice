import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  CatalogFacetPanel,
  type CatalogFilterState,
} from '@/components/catalog/CatalogFacetPanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import type { CollectionResponse } from '@/types/api';

export interface MobileFilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: CatalogFilterState;
  collections: CollectionResponse[];
  activeFilterCount: number;
  resultCount: number;
  onUpdateFilters: (patch: Partial<CatalogFilterState>) => void;
  onResetFilters: () => void;
  triggerClassName?: string;
}

export function MobileFilterSheet({
  open,
  onOpenChange,
  filters,
  collections,
  activeFilterCount,
  resultCount,
  onUpdateFilters,
  onResetFilters,
  triggerClassName,
}: MobileFilterSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={
            activeFilterCount > 0
              ? `Open filters (${activeFilterCount} active)`
              : 'Open filters'
          }
          className={cn(
            'h-10 gap-2 border-white/20 bg-obsidian-surface px-3.5 text-obsidian-text hover:border-gold-primary hover:text-gold-primary',
            triggerClassName
          )}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Filters</span>
          {activeFilterCount > 0 ? (
            <Badge
              variant="gold"
              className="ml-0.5 px-1.5 py-0 text-[10px] leading-4"
            >
              {activeFilterCount}
            </Badge>
          ) : null}
        </Button>
      </SheetTrigger>

      <SheetContent
        side="left"
        className="surface-obsidian flex h-full w-[88vw] max-w-sm flex-col border-r border-obsidian-gold bg-obsidian-surface p-0 text-obsidian-text"
      >
        <SheetHeader className="border-b border-white/10 px-5 py-4 pr-12">
          <span className="eyebrow-label text-gold-primary">
            Scentice Catalog
          </span>
          <SheetTitle className="font-serif text-2xl font-normal text-obsidian-text">
            Refine Archive
          </SheetTitle>
          <SheetDescription className="text-xs text-obsidian-muted">
            Filter by olfactory family, concentration, price, and longevity.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-5 py-3">
          <CatalogFacetPanel
            embedded
            filters={filters}
            collections={collections}
            activeFilterCount={activeFilterCount}
            onUpdateFilters={onUpdateFilters}
            onResetFilters={onResetFilters}
          />
        </div>

        <SheetFooter className="flex-row items-center gap-3 border-t border-white/10 bg-obsidian-bg px-5 py-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={activeFilterCount === 0}
            onClick={onResetFilters}
            className="h-11 flex-1 border-white/20 text-obsidian-text hover:border-gold-primary hover:text-gold-primary"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </Button>
          <Button
            type="button"
            variant="gold"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-11 flex-[1.6]"
          >
            Show {resultCount} {resultCount === 1 ? 'Scent' : 'Scents'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
