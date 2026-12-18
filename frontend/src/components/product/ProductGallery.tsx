import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { safeUrl } from '@/lib/api';
import { getPerfumeGalleryImages } from '@/lib/metadata';
import { cn } from '@/lib/utils';
import type { PerfumeResponse } from '@/types/api';

const FALLBACK_GALLERY_IMAGE = '/static/images/aura_oud.png';

const VIEW_LABELS = ['Bottle Portrait', 'Studio Composition', 'Editorial Ritual'] as const;

export interface ProductGalleryProps {
  perfume: PerfumeResponse;
  className?: string;
}

export function ProductGallery({ perfume, className }: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setActiveIndex(0);
    setFailedUrls({});
  }, [perfume.id]);

  const galleryImages = useMemo(() => {
    const rawImages = getPerfumeGalleryImages(perfume);
    const sanitized = rawImages
      .map((url) => safeUrl(url, { fallback: FALLBACK_GALLERY_IMAGE }) || FALLBACK_GALLERY_IMAGE)
      .filter((url, idx, arr) => arr.indexOf(url) === idx);

    return sanitized.length > 0 ? sanitized.slice(0, 3) : [FALLBACK_GALLERY_IMAGE];
  }, [perfume]);

  const safeIndex = Math.min(activeIndex, galleryImages.length - 1);
  const currentRawUrl = galleryImages[safeIndex] ?? FALLBACK_GALLERY_IMAGE;
  const activeImageUrl = failedUrls[currentRawUrl]
    ? safeUrl(perfume.image_url, { fallback: FALLBACK_GALLERY_IMAGE }) || FALLBACK_GALLERY_IMAGE
    : currentRawUrl;

  const isOutOfStock = perfume.stock_quantity <= 0;
  const isLowStock = perfume.stock_quantity > 0 && perfume.stock_quantity <= 5;
  const hasMultipleImages = galleryImages.length > 1;

  const handlePrev = () => {
    if (!hasMultipleImages) return;
    setActiveIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
  };

  const handleNext = () => {
    if (!hasMultipleImages) return;
    setActiveIndex((prev) => (prev + 1) % galleryImages.length);
  };

  const handleGalleryKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!hasMultipleImages) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      handlePrev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      handleNext();
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(galleryImages.length - 1);
    }
  };

  const handleImageError = (url: string) => {
    setFailedUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  return (
    <section
      aria-label={`${perfume.name} image gallery`}
      onKeyDown={handleGalleryKeyDown}
      className={cn('space-y-3', className)}
    >
      {/* Main 4:5 Editorial Gallery Frame */}
      <div className="group relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-ivory-border bg-ivory-surface">
        <img
          src={activeImageUrl}
          alt={`${perfume.name} — ${VIEW_LABELS[safeIndex] ?? `View ${safeIndex + 1}`}`}
          onError={() => handleImageError(currentRawUrl)}
          className={cn(
            'h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]',
            isOutOfStock && 'opacity-65 grayscale-[25%]'
          )}
        />

        {/* Top-Left Scent Group Badge */}
        <span className="absolute left-3.5 top-3.5 z-10 rounded-full border border-gold-accent/50 bg-ivory-bg/95 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-ink backdrop-blur-sm">
          {perfume.scent_group}
        </span>

        {/* Top-Right Stock Badge */}
        {isOutOfStock ? (
          <span className="absolute right-3.5 top-3.5 z-10 rounded-full border border-red-700/35 bg-ivory-bg/95 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#B91C1C] backdrop-blur-sm">
            Out of Stock
          </span>
        ) : isLowStock ? (
          <span className="absolute right-3.5 top-3.5 z-10 rounded-full border border-amber-700/35 bg-ivory-bg/95 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#B45309] backdrop-blur-sm">
            Low Stock · {perfume.stock_quantity} Left
          </span>
        ) : (
          <span className="absolute right-3.5 top-3.5 z-10 rounded-full border border-emerald-700/35 bg-ivory-bg/95 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#15803D] backdrop-blur-sm">
            In Stock
          </span>
        )}

        {/* Sold Out Overlay Stamp */}
        {isOutOfStock ? (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-ivory-ink/15">
            <span className="rounded-full border border-ivory-ink/30 bg-ivory-bg/95 px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-ivory-ink">
              Currently Sold Out
            </span>
          </div>
        ) : null}

        {/* Keyboard / Mouse Previous & Next Controls */}
        {hasMultipleImages ? (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous product image"
              className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-ivory-border bg-ivory-bg/90 text-ivory-ink opacity-90 transition-all hover:border-gold-accent hover:text-gold-ink focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent sm:opacity-0 sm:group-hover:opacity-100"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next product image"
              className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-ivory-border bg-ivory-bg/90 text-ivory-ink opacity-90 transition-all hover:border-gold-accent hover:text-gold-ink focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent sm:opacity-0 sm:group-hover:opacity-100"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        ) : null}

        {/* Subtle Frame Counter */}
        <div className="pointer-events-none absolute bottom-3 right-3 z-10 rounded-full border border-ivory-border bg-ivory-bg/90 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-ivory-muted backdrop-blur-sm">
          {safeIndex + 1} / {galleryImages.length}
        </div>
      </div>

      {/* 3-Thumbnail Selector Strip */}
      <div
        role="tablist"
        aria-label="Product angle thumbnails"
        className="grid grid-cols-3 gap-3"
      >
        {galleryImages.map((imgUrl, index) => {
          const resolvedThumb = failedUrls[imgUrl]
            ? safeUrl(perfume.image_url, { fallback: FALLBACK_GALLERY_IMAGE }) ||
              FALLBACK_GALLERY_IMAGE
            : imgUrl;
          const isSelected = index === safeIndex;
          const viewLabel = VIEW_LABELS[index] ?? `View ${index + 1}`;

          return (
            <button
              key={`${imgUrl}-${index}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-label={`Select ${viewLabel} (${index + 1} of ${galleryImages.length})`}
              onClick={() => setActiveIndex(index)}
              className={cn(
                'group/thumb relative aspect-square w-full overflow-hidden rounded-xl border bg-ivory-surface text-left transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent',
                isSelected
                  ? 'border-gold-accent ring-1 ring-gold-accent/60'
                  : 'border-ivory-border opacity-80 hover:border-ivory-ink/40 hover:opacity-100'
              )}
            >
              <img
                src={resolvedThumb}
                alt={`${perfume.name} thumbnail — ${viewLabel}`}
                loading="lazy"
                onError={() => handleImageError(imgUrl)}
                className="h-full w-full object-cover transition-transform duration-300 group-hover/thumb:scale-105"
              />
              <span
                className={cn(
                  'absolute inset-x-0 bottom-0 truncate border-t px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] transition-colors',
                  isSelected
                    ? 'border-gold-accent/40 bg-ivory-bg/95 text-gold-ink'
                    : 'border-ivory-border bg-ivory-bg/85 text-ivory-muted'
                )}
              >
                {viewLabel}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
