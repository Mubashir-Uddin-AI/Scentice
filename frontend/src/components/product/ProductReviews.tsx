import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, MessageSquarePlus, Star } from 'lucide-react';
import { useToast } from '@/components/common/ToastViewport';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, fetchPerfumeReviews, postPerfumeReview } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { ReviewResponse } from '@/types/api';

const INITIAL_VISIBLE_REVIEWS = 5;

const RATING_LABELS: Record<number, string> = {
  1: '1 / 5 — Light Impression',
  2: '2 / 5 — Fair',
  3: '3 / 5 — Balanced',
  4: '4 / 5 — Distinguished',
  5: '5 / 5 — Exceptional',
};

export interface ProductReviewsProps {
  perfumeId: number;
  perfumeName: string;
  initialAverageRating?: number | null;
  initialReviewsCount?: number | null;
  onSummaryChange?: (averageRating: number, reviewsCount: number) => void;
  className?: string;
}

interface FormErrors {
  customer_name?: string;
  rating?: string;
  comment?: string;
  submit?: string;
}

function formatReviewDate(isoDate: string): string {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-PK', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsed);
}

function sortReviewsNewestFirst(list: ReviewResponse[]): ReviewResponse[] {
  return [...list].sort((a, b) => {
    const timeA = Date.parse(a.created_at) || 0;
    const timeB = Date.parse(b.created_at) || 0;
    if (timeB !== timeA) return timeB - timeA;
    return b.id - a.id;
  });
}

export function ProductReviews({
  perfumeId,
  perfumeName,
  initialAverageRating,
  initialReviewsCount,
  onSummaryChange,
  className,
}: ProductReviewsProps) {
  const toast = useToast();
  const [reviews, setReviews] = useState<ReviewResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  // Submission form state
  const [customerName, setCustomerName] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onSummaryChangeRef = useRef(onSummaryChange);
  onSummaryChangeRef.current = onSummaryChange;

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError(null);
    setIsExpanded(false);
    setCustomerName('');
    setRating(5);
    setHoverRating(null);
    setComment('');
    setErrors({});

    fetchPerfumeReviews(perfumeId)
      .then((data) => {
        if (!active) return;
        const sorted = sortReviewsNewestFirst(Array.isArray(data) ? data : []);
        setReviews(sorted);
        const count = sorted.length;
        const avg =
          count > 0
            ? Number(
                (
                  sorted.reduce((sum, item) => sum + Number(item.rating || 0), 0) /
                  count
                ).toFixed(1)
              )
            : 0;
        onSummaryChangeRef.current?.(avg, count);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load customer impressions right now.';
        setLoadError(message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [perfumeId]);

  const { averageScore, totalCount, distribution } = useMemo(() => {
    if (isLoading && reviews.length === 0) {
      const initCount = Number(initialReviewsCount ?? 0);
      const initAvg = Number(initialAverageRating ?? 0);
      return {
        averageScore: initAvg,
        totalCount: initCount,
        distribution: [5, 4, 3, 2, 1].map((star) => ({ star, count: 0, pct: 0 })),
      };
    }

    const count = reviews.length;
    const sum = reviews.reduce((acc, item) => acc + Number(item.rating || 0), 0);
    const avg = count > 0 ? Number((sum / count).toFixed(1)) : 0;

    const countsByStar = new Map<number, number>([
      [5, 0],
      [4, 0],
      [3, 0],
      [2, 0],
      [1, 0],
    ]);
    for (const review of reviews) {
      const star = Math.max(1, Math.min(5, Math.round(review.rating)));
      countsByStar.set(star, (countsByStar.get(star) ?? 0) + 1);
    }

    return {
      averageScore: avg,
      totalCount: count,
      distribution: [5, 4, 3, 2, 1].map((star) => {
        const starCount = countsByStar.get(star) ?? 0;
        return {
          star,
          count: starCount,
          pct: count > 0 ? Math.round((starCount / count) * 100) : 0,
        };
      }),
    };
  }, [isLoading, reviews, initialAverageRating, initialReviewsCount]);

  const hasMoreReviews = reviews.length > INITIAL_VISIBLE_REVIEWS;
  const visibleReviews = isExpanded
    ? reviews
    : reviews.slice(0, INITIAL_VISIBLE_REVIEWS);
  const displayRating = hoverRating ?? rating;

  const validateForm = (): FormErrors => {
    const nextErrors: FormErrors = {};
    const trimmedName = customerName.trim();
    const trimmedComment = comment.trim();

    if (trimmedName.length < 2) {
      nextErrors.customer_name = 'Please enter at least 2 characters for your name.';
    } else if (trimmedName.length > 100) {
      nextErrors.customer_name = 'Name must be 100 characters or fewer.';
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      nextErrors.rating = 'Please select a star rating between 1 and 5.';
    }

    if (trimmedComment.length < 5) {
      nextErrors.comment = 'Please share at least 5 characters about your experience.';
    } else if (trimmedComment.length > 1000) {
      nextErrors.comment = 'Comment must be 1,000 characters or fewer.';
    }

    return nextErrors;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      toast.error('Please review the highlighted fields before submitting.');
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const created = await postPerfumeReview(perfumeId, {
        customer_name: customerName.trim(),
        rating,
        comment: comment.trim(),
      });

      const updatedList = sortReviewsNewestFirst([created, ...reviews]);
      setReviews(updatedList);
      setCustomerName('');
      setRating(5);
      setHoverRating(null);
      setComment('');

      const nextCount = updatedList.length;
      const nextAvg =
        nextCount > 0
          ? Number(
              (
                updatedList.reduce((acc, item) => acc + Number(item.rating || 0), 0) /
                nextCount
              ).toFixed(1)
            )
          : 0;
      onSummaryChange?.(nextAvg, nextCount);

      toast.success(`Thank you — your review for ${perfumeName} is now live.`);
    } catch (err: unknown) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Unable to publish your review right now. Please try again.';
      setErrors({ submit: message });
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="customer-impressions"
      aria-labelledby="customer-impressions-heading"
      className={cn(
        'scroll-mt-24 overflow-hidden rounded-2xl border border-ivory-border bg-ivory-elevated p-6 sm:p-8',
        className
      )}
    >
      {/* Header & Aggregate Rating Summary */}
      <div className="border-b border-ivory-border pb-6">
        <p className="eyebrow-label text-gold-ink">Verified Impressions</p>
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="customer-impressions-heading"
            className="font-serif text-2xl font-normal tracking-tight text-ivory-ink sm:text-3xl"
          >
            Customer Impressions
          </h2>
          <span className="text-xs font-medium uppercase tracking-[0.16em] text-ivory-muted">
            {totalCount} {totalCount === 1 ? 'Review' : 'Reviews'}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 rounded-xl border border-ivory-border bg-ivory-surface p-5 sm:grid-cols-[auto_1fr] sm:items-center">
          {/* Numeric Average Callout */}
          <div className="flex flex-col items-start sm:border-r sm:border-ivory-border sm:pr-6">
            <div className="flex items-baseline gap-1.5">
              <span className="font-serif text-4xl font-normal text-ivory-ink sm:text-5xl">
                {totalCount > 0 ? averageScore.toFixed(1) : '—'}
              </span>
              <span className="text-xs uppercase tracking-[0.16em] text-ivory-muted">
                / 5.0
              </span>
            </div>

            <div
              className="mt-2 flex items-center gap-1"
              aria-label={
                totalCount > 0
                  ? `Average rating ${averageScore.toFixed(1)} out of 5 stars`
                  : 'No reviews yet'
              }
            >
              {Array.from({ length: 5 }).map((_, index) => (
                <Star
                  key={index}
                  className={cn(
                    'h-4 w-4',
                    totalCount > 0 && index < Math.round(averageScore)
                      ? 'fill-gold-accent text-gold-accent'
                      : 'text-ivory-border'
                  )}
                  aria-hidden="true"
                />
              ))}
            </div>
            <p className="mt-1.5 text-xs text-ivory-muted">
              {totalCount > 0
                ? `Based on ${totalCount} patron ${totalCount === 1 ? 'impression' : 'impressions'}`
                : 'Awaiting first patron impression'}
            </p>
          </div>

          {/* 5-Star Distribution Bars */}
          <div className="space-y-1.5">
            {distribution.map((row) => (
              <div key={row.star} className="flex items-center gap-3 text-xs">
                <span className="w-8 font-mono text-[11px] font-medium text-ivory-ink">
                  {row.star} ★
                </span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ivory-border">
                  <div
                    className="h-full rounded-full bg-gold-accent transition-all duration-300"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span className="w-7 text-right font-mono text-[11px] text-ivory-muted">
                  {row.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reviews List */}
      <div className="mt-6">
        {isLoading ? (
          <div className="space-y-3" aria-label="Loading reviews">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-xl border border-ivory-border bg-ivory-surface p-4"
              >
                <div className="h-4 w-36 rounded bg-ivory-border" />
                <div className="mt-2.5 h-3 w-full rounded bg-ivory-border" />
                <div className="mt-1.5 h-3 w-4/5 rounded bg-ivory-border" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-ivory-border bg-ivory-surface p-5 text-sm text-[#B91C1C]">
            {loadError}
          </div>
        ) : reviews.length === 0 ? (
          <div className="rounded-xl border border-ivory-border bg-ivory-surface/70 p-6 text-center">
            <p className="font-serif text-lg text-ivory-ink">
              Be the first to document your wear impression.
            </p>
            <p className="mt-1 text-xs text-ivory-muted">
              Share longevity, projection, and accord notes for {perfumeName} below.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleReviews.map((review) => (
              <article
                key={review.id}
                className="rounded-xl border border-ivory-border bg-ivory-bg p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <h3 className="text-sm font-semibold text-ivory-ink">
                      {review.customer_name}
                    </h3>
                    <div
                      className="flex items-center gap-0.5"
                      aria-label={`Rated ${review.rating} out of 5 stars`}
                    >
                      {Array.from({ length: 5 }).map((_, starIdx) => (
                        <Star
                          key={starIdx}
                          className={cn(
                            'h-3.5 w-3.5',
                            starIdx < review.rating
                              ? 'fill-gold-accent text-gold-accent'
                              : 'text-ivory-border'
                          )}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  </div>

                  {review.created_at ? (
                    <time
                      dateTime={review.created_at}
                      className="text-[11px] uppercase tracking-[0.14em] text-ivory-muted"
                    >
                      {formatReviewDate(review.created_at)}
                    </time>
                  ) : null}
                </div>

                <p className="mt-2.5 whitespace-pre-line break-words text-sm leading-relaxed text-ivory-muted">
                  {review.comment}
                </p>
              </article>
            ))}

            {hasMoreReviews ? (
              <div className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  aria-expanded={isExpanded}
                  className="w-full border-ivory-border bg-ivory-surface text-ivory-ink hover:border-gold-accent hover:bg-ivory-bg hover:text-gold-ink"
                >
                  {isExpanded ? (
                    <>
                      <span>Show Less</span>
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <span>
                        See More Reviews ({reviews.length - INITIAL_VISIBLE_REVIEWS} more)
                      </span>
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Review Submission Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-8 border-t border-ivory-border pt-6"
      >
        <div className="flex items-center gap-2">
          <MessageSquarePlus className="h-4 w-4 text-gold-ink" aria-hidden="true" />
          <h3 className="font-serif text-xl font-normal text-ivory-ink">
            Write an Impression
          </h3>
        </div>
        <p className="mt-1 text-xs text-ivory-muted">
          Tell fellow collectors how {perfumeName} performs in your climate.
        </p>

        <div className="mt-5 space-y-4">
          {/* Customer Name & Rating Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="review-customer-name"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
              >
                Your Name <span className="text-[#B91C1C]">*</span>
              </label>
              <Input
                id="review-customer-name"
                type="text"
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  if (errors.customer_name) {
                    setErrors((prev) => ({ ...prev, customer_name: undefined }));
                  }
                }}
                placeholder="e.g. Hamza Qureshi"
                minLength={2}
                maxLength={100}
                required
                aria-invalid={Boolean(errors.customer_name)}
                aria-describedby={
                  errors.customer_name ? 'review-name-error' : undefined
                }
                className="border-ivory-border bg-ivory-elevated text-ivory-ink placeholder:text-ivory-muted/60 focus-visible:border-gold-accent"
              />
              {errors.customer_name ? (
                <p id="review-name-error" className="mt-1 text-xs text-[#B91C1C]">
                  {errors.customer_name}
                </p>
              ) : null}
            </div>

            <div>
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink">
                Your Rating <span className="text-[#B91C1C]">*</span>
              </span>
              <div className="flex min-h-[2.75rem] flex-wrap items-center justify-between gap-2 rounded-lg border border-ivory-border bg-ivory-elevated px-3.5 py-2">
                <div
                  className="flex items-center gap-1"
                  role="radiogroup"
                  aria-label="Star rating"
                >
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const active = starValue <= displayRating;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        role="radio"
                        aria-checked={rating === starValue}
                        aria-label={`Rate ${starValue} out of 5 stars`}
                        onClick={() => {
                          setRating(starValue);
                          if (errors.rating) {
                            setErrors((prev) => ({ ...prev, rating: undefined }));
                          }
                        }}
                        onMouseEnter={() => setHoverRating(starValue)}
                        onMouseLeave={() => setHoverRating(null)}
                        className="p-0.5 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent"
                      >
                        <Star
                          className={cn(
                            'h-5 w-5 transition-colors',
                            active
                              ? 'fill-gold-accent text-gold-accent'
                              : 'text-ivory-border'
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
                <span className="text-xs font-medium text-ivory-muted">
                  {RATING_LABELS[displayRating]}
                </span>
              </div>
              {errors.rating ? (
                <p className="mt-1 text-xs text-[#B91C1C]">{errors.rating}</p>
              ) : null}
            </div>
          </div>

          {/* Comment Textarea */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="review-comment"
                className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
              >
                Your Impression <span className="text-[#B91C1C]">*</span>
              </label>
              <span className="font-mono text-[11px] text-ivory-muted">
                {comment.trim().length} / 1000
              </span>
            </div>
            <textarea
              id="review-comment"
              rows={4}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                if (errors.comment) {
                  setErrors((prev) => ({ ...prev, comment: undefined }));
                }
              }}
              placeholder="Share notes on opening, dry-down, longevity, and occasions..."
              minLength={5}
              maxLength={1000}
              required
              aria-invalid={Boolean(errors.comment)}
              aria-describedby={errors.comment ? 'review-comment-error' : undefined}
              className="w-full rounded-lg border border-ivory-border bg-ivory-elevated px-3.5 py-2.5 text-sm text-ivory-ink placeholder:text-ivory-muted/60 focus-visible:border-gold-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent"
            />
            {errors.comment ? (
              <p id="review-comment-error" className="mt-1 text-xs text-[#B91C1C]">
                {errors.comment}
              </p>
            ) : null}
          </div>

          {errors.submit ? (
            <p
              role="alert"
              className="rounded-lg border border-red-700/30 bg-red-50 px-3.5 py-2.5 text-xs text-[#B91C1C]"
            >
              {errors.submit}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-ivory-muted">
              Minimum 2 characters for name and 5 characters for comment.
            </p>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-ivory-ink text-ivory-bg hover:bg-[#292524]"
            >
              {isSubmitting ? 'Publishing...' : 'Publish Impression'}
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}
