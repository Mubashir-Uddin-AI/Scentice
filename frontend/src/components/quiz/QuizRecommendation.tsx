import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Star,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCart } from '@/context/CartContext';
import { safeUrl } from '@/lib/api';
import {
  getHoverImageUrl,
  getLongevityDescriptor,
  getSillageDescriptor,
} from '@/lib/metadata';
import type {
  QuizRecommendationResult,
  QuizScoredMatch,
} from '@/lib/quizEngine';
import { cn, formatPKR } from '@/lib/utils';
import type { PerfumeResponse } from '@/types/api';

export interface QuizRecommendationProps {
  result: QuizRecommendationResult;
  onRetake: () => void;
}

function getStockStatus(perfume: PerfumeResponse) {
  if (perfume.stock_quantity <= 0) {
    return {
      label: 'Out of Stock',
      isOut: true,
      badgeClass: 'border-red-400/40 bg-obsidian-bg/90 text-red-400',
    };
  }
  if (perfume.stock_quantity <= 5) {
    return {
      label: `Only ${perfume.stock_quantity} Left`,
      isOut: false,
      badgeClass: 'border-amber-400/40 bg-obsidian-bg/90 text-amber-300',
    };
  }
  return {
    label: 'In Stock',
    isOut: false,
    badgeClass: 'border-emerald-400/35 bg-obsidian-bg/85 text-emerald-300',
  };
}

function getPrimaryNote(noteGroup: string): string {
  return noteGroup.split(',')[0]?.trim() || noteGroup;
}

function PerformanceBar({
  label,
  rating,
  descriptor,
}: {
  label: string;
  rating: number;
  descriptor: string;
}) {
  const clamped = Math.max(0, Math.min(10, rating));
  const widthPct = `${clamped * 10}%`;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-obsidian-muted">
          {label}
        </span>
        <span className="font-mono text-[11px] text-obsidian-text">
          {clamped}/10{' '}
          <span className="font-sans text-obsidian-muted">• {descriptor}</span>
        </span>
      </div>
      <div className="mt-2 h-1.5 w-full rounded-pill bg-white/10">
        <div
          className="h-full rounded-pill bg-gold-primary transition-all duration-500"
          style={{ width: widthPct }}
        />
      </div>
    </div>
  );
}

function PrimarySpotlightCard({ match }: { match: QuizScoredMatch }) {
  const { addItem } = useCart();
  const [hoverFailed, setHoverFailed] = useState(false);

  const { perfume, metadata, matchPercentage, reasons, roleLabel } = match;
  const primaryImage =
    safeUrl(perfume.image_url, { fallback: '/static/images/aura_oud.png' }) ||
    '/static/images/aura_oud.png';
  const hoverImage = safeUrl(getHoverImageUrl(perfume));
  const hasHoverSwap =
    Boolean(hoverImage) && hoverImage !== primaryImage && !hoverFailed;

  const stock = getStockStatus(perfume);
  const formattedPrice = formatPKR(perfume.price_pkr);
  const ratingVal = Number(perfume.average_rating ?? 0);
  const reviewsCount = Number(perfume.reviews_count ?? 0);
  const productHref = `/product/${perfume.id}`;

  const handleAddToBag = () => {
    if (stock.isOut) return;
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
    <article className="rounded-none border border-gold-primary/40 bg-obsidian-card">
      {/* Top Spotlight Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gold-primary/20 bg-obsidian-surface px-5 py-3.5 sm:px-7">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-3.5 w-3.5 text-gold-primary" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-primary">
            {roleLabel}
          </span>
        </div>
        <span className="rounded-pill border border-gold-primary/40 bg-gold-primary/10 px-3 py-1 font-mono text-[11px] font-semibold tracking-[0.1em] text-gold-primary">
          {matchPercentage}% Olfactory Match
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* 4:5 Bottle Visual */}
        <div className="border-b border-white/10 lg:col-span-5 lg:border-b-0 lg:border-r">
          <Link
            to={productHref}
            aria-label={`Explore ${perfume.name} fragrance detail`}
            className="group relative block aspect-[4/5] w-full overflow-hidden bg-obsidian-surface"
          >
            <img
              src={primaryImage}
              alt={`${perfume.name} 50ml bottle by Scentice`}
              className={cn(
                'h-full w-full object-cover transition-all duration-700',
                hasHoverSwap
                  ? 'group-hover:scale-105 group-hover:opacity-0'
                  : 'group-hover:scale-105',
                stock.isOut && 'opacity-55 grayscale-[35%]'
              )}
            />
            {hasHoverSwap && hoverImage ? (
              <img
                src={hoverImage}
                alt={`${perfume.name} studio angle`}
                onError={() => setHoverFailed(true)}
                className={cn(
                  'absolute inset-0 h-full w-full object-cover opacity-0 transition-all duration-500 group-hover:scale-105 group-hover:opacity-100',
                  stock.isOut && 'grayscale-[35%]'
                )}
              />
            ) : null}

            <span className="absolute left-4 top-4 z-10 rounded-pill border border-gold-primary/40 bg-obsidian-bg/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-primary backdrop-blur-sm">
              {perfume.scent_group}
            </span>

            <span
              className={cn(
                'absolute right-4 top-4 z-10 rounded-pill border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] backdrop-blur-sm',
                stock.badgeClass
              )}
            >
              {stock.label}
            </span>
          </Link>
        </div>

        {/* Details, Notes, Performance & Actions */}
        <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7 lg:p-10">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-obsidian-muted">
                <span>{perfume.intensity}</span>
                <span className="mx-2 text-gold-primary/70" aria-hidden="true">
                  •
                </span>
                <span>50ml Signature Flacon</span>
              </p>
              <span className="rounded-pill border border-white/15 bg-obsidian-surface px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-obsidian-text">
                {metadata.season}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-4">
              <Link to={productHref} className="group inline-block">
                <h3 className="font-serif text-3xl font-normal tracking-tight text-obsidian-text transition-colors group-hover:text-gold-primary sm:text-4xl lg:text-5xl">
                  {perfume.name}
                </h3>
              </Link>
              <span className="font-mono text-xl font-medium tracking-wide text-gold-primary sm:text-2xl">
                {formattedPrice}
              </span>
            </div>

            <p className="mt-1.5 text-sm italic text-obsidian-muted">
              {metadata.subtitle}
            </p>

            {reviewsCount > 0 ? (
              <div className="mt-3 flex items-center gap-2">
                <div
                  className="flex items-center gap-0.5 text-gold-primary"
                  aria-label={`${ratingVal.toFixed(1)} out of 5 stars`}
                >
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className={cn(
                        'h-3.5 w-3.5',
                        idx < Math.round(ratingVal)
                          ? 'fill-gold-primary text-gold-primary'
                          : 'text-white/20'
                      )}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <span className="text-xs font-medium text-obsidian-text">
                  {ratingVal.toFixed(1)}
                </span>
                <span className="text-xs text-obsidian-muted">
                  ({reviewsCount} {reviewsCount === 1 ? 'impression' : 'impressions'})
                </span>
              </div>
            ) : null}

            <p className="mt-4 text-sm leading-relaxed text-obsidian-muted">
              {metadata.description}
            </p>

            {/* Match Reason Tags */}
            <div className="mt-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-primary">
                Why This Fits Your Diagnostic
              </p>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {reasons.map((reason) => (
                  <li
                    key={reason}
                    className="inline-flex items-center gap-1.5 rounded-pill border border-gold-primary/30 bg-gold-primary/[0.08] px-3 py-1.5 text-xs text-obsidian-text"
                  >
                    <Check
                      className="h-3 w-3 shrink-0 text-gold-primary"
                      aria-hidden="true"
                    />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Structured Top / Heart / Base Note Summary */}
            <div className="mt-6 grid grid-cols-1 gap-3 border-y border-white/10 py-5 sm:grid-cols-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-primary">
                  Top Note
                </p>
                <p className="mt-1 text-xs leading-relaxed text-obsidian-text">
                  {perfume.top_note}
                </p>
              </div>
              <div className="sm:border-l sm:border-white/10 sm:pl-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-primary">
                  Heart Note
                </p>
                <p className="mt-1 text-xs leading-relaxed text-obsidian-text">
                  {perfume.heart_note}
                </p>
              </div>
              <div className="sm:border-l sm:border-white/10 sm:pl-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-primary">
                  Base Note
                </p>
                <p className="mt-1 text-xs leading-relaxed text-obsidian-text">
                  {perfume.base_note}
                </p>
              </div>
            </div>

            {/* Longevity & Sillage Readout */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <PerformanceBar
                label="Longevity"
                rating={perfume.longevity_rating}
                descriptor={getLongevityDescriptor(perfume.longevity_rating)}
              />
              <PerformanceBar
                label="Sillage"
                rating={perfume.sillage_rating}
                descriptor={getSillageDescriptor(perfume.sillage_rating)}
              />
            </div>
          </div>

          {/* Primary Actions */}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleAddToBag}
              disabled={stock.isOut}
              className={cn(
                'flex flex-1 items-stretch border text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors duration-300',
                stock.isOut
                  ? 'cursor-not-allowed border-white/15 bg-obsidian-surface text-obsidian-muted opacity-60'
                  : 'border-gold-primary bg-gold-primary text-obsidian-bg hover:bg-gold-hover'
              )}
            >
              <span className="flex flex-1 items-center justify-center gap-2 px-4 py-3.5">
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{stock.isOut ? 'Out of Stock' : 'Add to Bag'}</span>
              </span>
              <span
                className={cn(
                  'flex items-center justify-center border-l px-4 py-3.5 font-mono text-[11px] tracking-[0.08em]',
                  stock.isOut ? 'border-white/15' : 'border-obsidian-bg/20'
                )}
              >
                {formattedPrice}
              </span>
            </button>

            <Button variant="obsidian" size="lg" asChild className="sm:min-w-[180px]">
              <Link to={productHref}>
                <span>Explore Detail</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}

function ComplementaryMatchCard({ match }: { match: QuizScoredMatch }) {
  const { addItem } = useCart();
  const { perfume, metadata, matchPercentage, reasons, roleLabel } = match;

  const primaryImage =
    safeUrl(perfume.image_url, { fallback: '/static/images/aura_oud.png' }) ||
    '/static/images/aura_oud.png';
  const stock = getStockStatus(perfume);
  const formattedPrice = formatPKR(perfume.price_pkr);
  const productHref = `/product/${perfume.id}`;

  const handleAddToBag = () => {
    if (stock.isOut) return;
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
    <article className="flex flex-col justify-between rounded-none border border-white/15 bg-obsidian-card transition-colors duration-300 hover:border-gold-primary/45">
      <div>
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-obsidian-surface px-5 py-3">
          <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-primary">
            {roleLabel}
          </span>
          <span className="font-mono text-[11px] text-obsidian-muted">
            {matchPercentage}% Match
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr]">
          {/* Bottle Visual */}
          <Link
            to={productHref}
            aria-label={`View ${perfume.name} details`}
            className="group relative block aspect-[4/5] w-full overflow-hidden border-b border-white/10 bg-obsidian-surface sm:border-b-0 sm:border-r"
          >
            <img
              src={primaryImage}
              alt={`${perfume.name} 50ml bottle by Scentice`}
              loading="lazy"
              className={cn(
                'h-full w-full object-cover transition-transform duration-700 group-hover:scale-105',
                stock.isOut && 'opacity-50 grayscale-[35%]'
              )}
            />
            <span className="absolute left-3 top-3 z-10 rounded-pill border border-gold-primary/40 bg-obsidian-bg/85 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-primary backdrop-blur-sm">
              {perfume.scent_group}
            </span>
            <span
              className={cn(
                'absolute bottom-3 left-3 z-10 rounded-pill border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] backdrop-blur-sm',
                stock.badgeClass
              )}
            >
              {stock.label}
            </span>
          </Link>

          {/* Details */}
          <div className="flex flex-col justify-between p-5">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <Link to={productHref} className="group">
                  <h4 className="font-serif text-2xl font-normal tracking-tight text-obsidian-text transition-colors group-hover:text-gold-primary">
                    {perfume.name}
                  </h4>
                </Link>
                <span className="font-mono text-sm font-medium text-gold-primary">
                  {formattedPrice}
                </span>
              </div>

              <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-obsidian-muted">
                {perfume.intensity} • {metadata.season}
              </p>

              <p className="mt-2 text-xs italic text-obsidian-muted">
                {metadata.subtitle}
              </p>

              <p
                className="mt-3 border-t border-white/10 pt-3 text-[11px] text-obsidian-text"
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

              <p className="mt-2 font-mono text-[11px] text-obsidian-muted">
                Longevity {perfume.longevity_rating}/10 • Sillage {perfume.sillage_rating}/10
              </p>

              <ul className="mt-3 space-y-1.5">
                {reasons.slice(0, 2).map((reason) => (
                  <li
                    key={reason}
                    className="flex items-start gap-1.5 text-xs leading-snug text-obsidian-muted"
                  >
                    <Check
                      className="mt-0.5 h-3 w-3 shrink-0 text-gold-primary"
                      aria-hidden="true"
                    />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5 pt-2">
              <Button
                type="button"
                variant={stock.isOut ? 'obsidian' : 'gold'}
                size="sm"
                onClick={handleAddToBag}
                disabled={stock.isOut}
                className="flex-1"
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{stock.isOut ? 'Out of Stock' : 'Add to Bag'}</span>
              </Button>
              <Button variant="obsidian" size="sm" asChild className="flex-1">
                <Link to={productHref}>
                  <span>Explore Detail</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export function QuizRecommendation({
  result,
  onRetake,
}: QuizRecommendationProps) {
  const { primary, complementary, profileSummary } = result;

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      {/* Archetype & Diagnostic Summary */}
      <div className="border-b border-white/10 pb-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow-label text-gold-primary">
              Your Olfactory Prescription
            </p>
            <h2 className="section-heading mt-2 text-obsidian-text">
              {profileSummary.archetypeTitle}
            </h2>
            <p className="mt-1 font-serif text-lg italic text-gold-primary/90">
              {profileSummary.archetypeSubtitle}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-obsidian-muted sm:text-base">
              {profileSummary.description}
            </p>
          </div>

          <Button
            type="button"
            variant="obsidian"
            onClick={onRetake}
            className="self-start lg:self-end"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retake Diagnostic</span>
          </Button>
        </div>

        {/* Selected Criteria Pills */}
        <div className="mt-5 flex flex-wrap gap-2">
          {profileSummary.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-pill border border-white/15 bg-obsidian-surface px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-obsidian-text"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Primary Signature Match */}
      <PrimarySpotlightCard match={primary} />

      {/* 2 Complementary Recommendations */}
      {complementary.length > 0 ? (
        <section aria-labelledby="complementary-matches-heading" className="pt-2">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow-label text-gold-primary">
                Layering & Wardrobe Pairings
              </p>
              <h3
                id="complementary-matches-heading"
                className="mt-1 font-serif text-2xl font-normal text-obsidian-text sm:text-3xl"
              >
                Complementary Recommendations
              </h3>
            </div>
            <p className="text-xs text-obsidian-muted">
              Curated counterparts to expand your rotation across day, dusk, and climate.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {complementary.map((match) => (
              <ComplementaryMatchCard key={match.perfume.id} match={match} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Bottom Footer Action Bar */}
      <div className="flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 sm:flex-row">
        <p className="text-xs text-obsidian-muted">
          Want to calibrate a scent for another climate or occasion?
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="obsidian" onClick={onRetake}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retake Diagnostic</span>
          </Button>
          <Button variant="gold" asChild>
            <Link to="/collections">
              <span>Explore Full Collection</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default QuizRecommendation;
